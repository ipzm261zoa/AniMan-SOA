"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState} from "react";
import type {MediaType} from "@/features/reviews/data/reviews";
import {EditIcon, MoreIcon, TrashIcon} from "@/components/ui/icons";

type Props = {
    type: MediaType;
    mediaId: number;
    reviewId: number;
    canEdit: boolean;
    canDelete: boolean;
};

type SaveResponse = {
    error?: string;
};

export default function ReviewActionsMenu({
    type,
    mediaId,
    reviewId,
    canEdit,
    canDelete,
}: Props) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);

    if (!canEdit && !canDelete) {
        return null;
    }

    async function deleteReview() {
        if (!window.confirm("Видалити відгук?")) {
            return;
        }

        setIsLoading(true);

        const response = await fetch("/api/reviews", {
            method: "DELETE",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                id: reviewId,
                type,
                mediaId,
            }),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            window.alert(data.error || "Не вдалося видалити відгук");
            return;
        }

        router.push(`/${type}/${mediaId}/reviews`);
        router.refresh();
    }

    return (
        <details className="group relative">
            <summary className="flex size-8 cursor-pointer list-none items-center justify-center rounded-am-sm border border-am-border text-am-ink-3 transition hover:bg-am-surface-2 hover:text-am-ink">
                <MoreIcon size={16} />
            </summary>
            <div className="absolute right-0 z-20 mt-1 grid min-w-36 overflow-hidden rounded-am-md border border-am-border bg-am-surface p-1 text-sm shadow-am-2">
                {canEdit && (
                    <Link className="flex items-center gap-2 rounded-am-sm px-3 py-2 text-am-ink-2 hover:bg-am-surface-2" href={`/${type}/${mediaId}/reviews/create`}>
                        <EditIcon size={14} /> Редагувати
                    </Link>
                )}
                {canDelete && (
                    <button
                        className="flex items-center gap-2 rounded-am-sm px-3 py-2 text-left text-am-danger hover:bg-am-danger-soft disabled:opacity-50"
                        disabled={isLoading}
                        onClick={deleteReview}
                        type="button"
                    >
                        <TrashIcon size={14} /> Видалити
                    </button>
                )}
            </div>
        </details>
    );
}
