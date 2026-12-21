import type {Metadata} from "next";
import {notFound} from "next/navigation";
import ReviewActionsMenu from "@/features/reviews/components/ReviewActionsMenu";
import CommentSection from "@/features/comments/components/CommentSection";
import {Breadcrumbs} from "@/components/ui/Breadcrumbs";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {getAnimeId} from "@/lib/data/anime";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata} from "@/lib/helpers/metadata";
import {getReviewComments} from "@/features/comments/data/comments";
import {getReviewDetail} from "@/features/reviews/data/reviews";
import {getReviewSentimentClassName, getReviewSentimentLabel} from "@/features/reviews/helpers/reviews";

type Props = {
    params: Promise<{id: string; reviewId: string}>;
};

export async function generateMetadata({params}: Props): Promise<Metadata> {
    const {id, reviewId} = await params;
    const data = await getAnimeId(Number(id));

    if (!data) {
        return {title: "Аніме не знайдено"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `Рецензія · ${title}`,
        description: `Рецензія на аніме «${title}» на AniMan.`,
        path: `/anime/${id}/reviews/${reviewId}`,
        image: getImageSrc(data),
    });
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat("uk-UA", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    }).format(new Date(value));
}

function getInitials(nickname: string) {
    return nickname.slice(0, 2).toUpperCase();
}

export default async function AnimeReviewDetailPage({params}: Props) {
    const {id, reviewId} = await params;
    const animeId = Number(id);
    const parsedReviewId = Number(reviewId);
    const user = await getCurrentUser();
    const review = await getReviewDetail(parsedReviewId, user?.id);

    if (!review || review.mediaType !== "anime" || review.mediaId !== animeId) {
        notFound();
    }

    const commentPage = await getReviewComments(review.id);
    const isOwnReview = review.userId === user?.id;

    return (
        <main>
            <Breadcrumbs
                items={[
                    {label: "Каталог аніме", href: "/anime"},
                    {label: review.mediaTitle, href: `/anime/${animeId}`},
                    {label: "Відгуки", href: `/anime/${animeId}/reviews`},
                    {label: "Відгук"},
                ]}
            />

            <article className="mt-5 border border-gray-200 bg-white p-4">
                <div className="flex items-start justify-between gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                        <span
                            className="flex h-10 w-10 shrink-0 items-center justify-center bg-gray-200 bg-cover bg-center text-xs font-bold text-gray-700"
                            style={review.user.imageUrl ? {backgroundImage: `url(${review.user.imageUrl})`} : undefined}
                        >
                            {!review.user.imageUrl && getInitials(review.user.nickname)}
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate font-medium">{review.user.nickname}</span>
                            <span className="text-xs text-gray-500">{formatDate(review.updatedAt)}</span>
                        </span>
                    </div>
                    <div className="flex shrink-0 items-start gap-2">
                        <span className={`border px-2 py-1 text-xs font-medium ${getReviewSentimentClassName(review.sentiment)}`}>
                            {getReviewSentimentLabel(review.sentiment)}
                        </span>
                        {review.score && (
                            <div className="border border-gray-300 px-2 py-1 text-sm font-bold">
                                {review.score}/10
                            </div>
                        )}
                        <ReviewActionsMenu
                            canDelete={isOwnReview || can(user?.capabilities, "community.moderate")}
                            canEdit={isOwnReview}
                            mediaId={animeId}
                            reviewId={review.id}
                            type="anime"
                        />
                    </div>
                </div>

                <p className="mt-4 whitespace-pre-line text-sm leading-6 text-gray-800">{review.content}</p>
                <div className="mt-3 flex gap-2 text-sm font-bold">
                    <span className="border border-green-200 px-2 py-1 text-green-700">+{review.reactions.likes}</span>
                    <span className="border border-red-200 px-2 py-1 text-red-700">-{review.reactions.dislikes}</span>
                </div>
            </article>

            <CommentSection
                comments={commentPage.comments}
                hasMore={commentPage.hasMore}
                totalCount={commentPage.totalCount}
                currentUserId={user?.id ?? null}
                capabilities={user?.capabilities}
                isAuthenticated={Boolean(user)}
                mediaId={animeId}
                reviewId={review.id}
                type="anime"
            />
        </main>
    );
}
