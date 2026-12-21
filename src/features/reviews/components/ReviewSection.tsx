"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState} from "react";
import {can, type Capability} from "@/features/auth/helpers/permissions";
import ReviewActionsMenu from "@/features/reviews/components/ReviewActionsMenu";
import type {MediaReview, MediaType} from "@/features/reviews/data/reviews";
import {getReviewSentimentLabel} from "@/features/reviews/helpers/reviews";
import type {ReviewSentiment} from "@/features/reviews/helpers/reviews";
import {Avatar} from "@/components/ui/Avatar";
import {Badge, type BadgeTone, ScoreChip} from "@/components/ui/Badge";
import {Card, SectionHeader} from "@/components/ui/Card";
import {buttonClasses} from "@/components/ui/button";
import {HeartIcon} from "@/components/ui/icons";

type Props = {
    type: MediaType;
    mediaId: number;
    isAuthenticated: boolean;
    capabilities?: Capability[];
    currentUserId?: string | null;
    reviews: MediaReview[];
    totalCount?: number;
    listCount?: number;
};

const listCountFormatter = new Intl.NumberFormat("uk-UA");

type SaveResponse = {
    error?: string;
};

function formatDate(value: string) {
    return new Intl.DateTimeFormat("uk-UA", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    }).format(new Date(value));
}

function getProfilePath(nickname: string) {
    return `/profile/${encodeURIComponent(nickname)}`;
}

function sentimentTone(sentiment: ReviewSentiment | null): BadgeTone {
    switch (sentiment) {
        case "positive":
            return "success";
        case "negative":
            return "danger";
        case "neutral":
            return "neutral";
        default:
            return "outline";
    }
}

export default function ReviewSection({
    type,
    mediaId,
    isAuthenticated,
    capabilities,
    currentUserId = null,
    reviews,
    totalCount = reviews.length,
    listCount,
}: Props) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const createHref = `/${type}/${mediaId}/reviews/create`;
    const allHref = `/${type}/${mediaId}/reviews`;

    async function reactToReview(reviewId: number, value: 1 | -1) {
        if (!isAuthenticated) {
            router.push(`/auth/login?next=${allHref}`);
            return;
        }

        setIsLoading(true);
        setError("");

        const response = await fetch("/api/reviews/reactions", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({reviewId, value}),
        });
        const data = (await response.json()) as SaveResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося зберегти реакцію");
            return;
        }

        router.refresh();
    }

    return (
        <Card className="grid gap-4" pad="lg">
            <SectionHeader
                action={
                    <div className="flex flex-wrap gap-2">
                        <Link className={buttonClasses({variant: "outline", size: "sm"})} href={allHref}>
                            Усі відгуки
                        </Link>
                        <Link
                            className={buttonClasses({variant: "primary", size: "sm"})}
                            href={isAuthenticated ? createHref : `/auth/login?next=${createHref}`}
                        >
                            {isAuthenticated ? "Написати відгук" : "Увійти для відгуку"}
                        </Link>
                    </div>
                }
                count={totalCount}
                subtitle={listCount != null && listCount > 0 ? `${listCountFormatter.format(listCount)} у списках` : undefined}
                title="Відгуки спільноти"
            />

            {error && <span className="text-sm text-am-danger">{error}</span>}

            {reviews.length > 0 ? (
                <div className="grid gap-3">
                    {reviews.map((review) => {
                        const isOwnReview = review.userId === currentUserId;
                        const canModerate = isOwnReview || can(capabilities, "community.moderate");
                        const reviewHref = `/${type}/${mediaId}/reviews/${review.id}`;
                        const likeActive = review.reactions.currentUserReaction === 1;
                        const dislikeActive = review.reactions.currentUserReaction === -1;

                        return (
                            <article className="rounded-am-md border border-am-border bg-am-surface p-3.5" key={review.id}>
                                <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <Avatar imageUrl={review.user.imageUrl} name={review.user.nickname} size={40} />
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    className="truncate text-[13px] font-bold text-am-ink hover:underline"
                                                    href={getProfilePath(review.user.nickname)}
                                                    title={review.user.nickname}
                                                >
                                                    {review.user.nickname}
                                                </Link>
                                                <Link className="text-xs font-medium text-am-primary-ink hover:underline" href={reviewHref}>
                                                    Перейти до відгуку
                                                </Link>
                                            </div>
                                            <div className="text-xs text-am-ink-4">{formatDate(review.updatedAt)}</div>
                                        </div>
                                    </div>

                                    <div className="flex max-w-full flex-wrap items-center gap-2">
                                        <Badge size="sm" tone={sentimentTone(review.sentiment)}>
                                            {getReviewSentimentLabel(review.sentiment)}
                                        </Badge>
                                        {review.score != null && <ScoreChip score={review.score} />}
                                        <ReviewActionsMenu
                                            canDelete={canModerate}
                                            canEdit={isOwnReview}
                                            mediaId={mediaId}
                                            reviewId={review.id}
                                            type={type}
                                        />
                                    </div>
                                </div>

                                <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-am-ink-2">{review.content}</p>

                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <button
                                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                            likeActive
                                                ? "border-am-success bg-am-success-soft text-am-success-ink"
                                                : "border-am-border text-am-ink-3 hover:bg-am-surface-2"
                                        }`}
                                        disabled={isLoading || isOwnReview}
                                        onClick={() => reactToReview(review.id, 1)}
                                        title={isOwnReview ? "Не можна оцінювати власний відгук" : "Відгук був корисним"}
                                        type="button"
                                    >
                                        <HeartIcon size={13} /> {review.reactions.likes}
                                    </button>
                                    <button
                                        className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                            dislikeActive
                                                ? "border-am-danger bg-am-danger-soft text-am-danger-ink"
                                                : "border-am-border text-am-ink-3 hover:bg-am-surface-2"
                                        }`}
                                        disabled={isLoading || isOwnReview}
                                        onClick={() => reactToReview(review.id, -1)}
                                        title={isOwnReview ? "Не можна оцінювати власний відгук" : "Відгук був некорисним"}
                                        type="button"
                                    >
                                        − {review.reactions.dislikes}
                                    </button>
                                    <Link className="ml-1 text-xs text-am-ink-3 hover:text-am-ink-2" href={reviewHref}>
                                        Відповідей: {review.commentCount}
                                    </Link>
                                </div>
                            </article>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-am-md border border-am-border bg-am-surface-2 p-4 text-sm text-am-ink-2">
                    Відгуків поки немає.
                </div>
            )}
        </Card>
    );
}
