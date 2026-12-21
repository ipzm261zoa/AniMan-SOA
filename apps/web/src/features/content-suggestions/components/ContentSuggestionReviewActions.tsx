"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import {buttonClasses} from "@/components/ui/button";

type Props = {
    id: number;
};

export default function ContentSuggestionReviewActions({id}: Props) {
    const router = useRouter();
    const [reviewComment, setReviewComment] = useState("");
    const [error, setError] = useState<string | null>(null);
    const [loadingAction, setLoadingAction] = useState<"approve" | "reject" | null>(null);

    const submit = async (action: "approve" | "reject") => {
        setError(null);
        setLoadingAction(action);

        try {
            const response = await fetch("/api/content-suggestions", {
                body: JSON.stringify({
                    action,
                    id,
                    reviewComment,
                }),
                headers: {"Content-Type": "application/json"},
                method: "PATCH",
            });
            const data = await response.json();

            if (!response.ok || !data?.success) {
                throw new Error(data?.error || "Не вдалося опрацювати пропозицію");
            }

            router.refresh();
        } catch (caughtError) {
            setError(caughtError instanceof Error ? caughtError.message : "Не вдалося опрацювати пропозицію");
        } finally {
            setLoadingAction(null);
        }
    };

    return (
        <div className="grid gap-2">
            <textarea
                className="input min-h-[56] resize-y text-sm"
                onChange={(event) => setReviewComment(event.target.value)}
                placeholder="Коментар модератора"
                value={reviewComment}
            />
            {error && <p className="text-sm text-am-danger-ink">{error}</p>}
            <div className="flex flex-wrap gap-2">
                <button
                    className={buttonClasses({variant: "soft", size: "md"})}
                    disabled={Boolean(loadingAction)}
                    onClick={() => submit("approve")}
                    type="button"
                >
                    {loadingAction === "approve" ? "Схвалення..." : "Схвалити"}
                </button>
                <button
                    className={buttonClasses({variant: "danger", size: "md"})}
                    disabled={Boolean(loadingAction)}
                    onClick={() => submit("reject")}
                    type="button"
                >
                    {loadingAction === "reject" ? "Відхилення..." : "Відхилити"}
                </button>
            </div>
        </div>
    );
}
