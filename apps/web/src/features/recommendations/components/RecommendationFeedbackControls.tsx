"use client";

import {useRouter} from "next/navigation";
import {useState} from "react";
import type {ReactNode} from "react";
import type {RecommendationFeedbackAction} from "@/generated/prisma/client";
import {buttonClasses} from "@/components/ui/button";
import {BookmarkIcon, CloseIcon, HeartIcon} from "@/components/ui/icons";

type Props = {
    type: "anime" | "manga";
    id: number;
    mediaHref: string;
    initialAction?: RecommendationFeedbackAction | null;
    extraAction?: ReactNode;
};

type FeedbackResponse = {
    error?: string;
    feedback?: {
        action: RecommendationFeedbackAction;
    } | null;
};

const actions: Array<{
    action: RecommendationFeedbackAction;
    label: string;
    icon: typeof HeartIcon;
}> = [
    {action: "INTERESTED", label: "Цікаво", icon: HeartIcon},
    {action: "NOT_INTERESTED", label: "Не цікаво", icon: CloseIcon},
    {action: "HIDDEN", label: "Приховати", icon: BookmarkIcon},
];

export default function RecommendationFeedbackControls({
    type,
    id,
    mediaHref,
    initialAction = null,
    extraAction = null,
}: Props) {
    const router = useRouter();
    const [action, setAction] = useState<RecommendationFeedbackAction | null>(initialAction);
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState("");

    async function saveFeedback(nextAction: RecommendationFeedbackAction) {
        setIsSaving(true);
        setError("");

        const isRemoving = action === nextAction;
        const response = await fetch("/api/recommendations/feedback", {
            method: isRemoving ? "DELETE" : "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                type,
                mediaId: id,
                action: nextAction,
            }),
        });

        if (response.status === 401) {
            router.push(`/auth/login?next=${encodeURIComponent(mediaHref)}`);
            return;
        }

        const data = (await response.json().catch(() => ({}))) as FeedbackResponse;
        setIsSaving(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти реакцію");
            return;
        }

        setAction(isRemoving ? null : data.feedback?.action ?? nextAction);
        router.refresh();
    }

    return (
        <div className="grid gap-2 border-t border-dashed border-am-border pt-2">
            <div className="grid grid-cols-2 gap-1.5">
                {extraAction}
                {actions.map(({action: itemAction, label, icon: Icon}) => {
                    const isActive = action === itemAction;

                    return (
                        <button
                            className={buttonClasses({
                                variant: isActive ? "primary" : "outline",
                                size: "sm",
                                full: true,
                                className: "min-h-8 px-2.5 text-[11px]",
                            })}
                            disabled={isSaving}
                            key={itemAction}
                            onClick={() => saveFeedback(itemAction)}
                            type="button"
                        >
                            <Icon size={13} /> {label}
                        </button>
                    );
                })}
            </div>

            {error && <span className="text-[11px] font-medium text-am-danger">{error}</span>}
        </div>
    );
}
