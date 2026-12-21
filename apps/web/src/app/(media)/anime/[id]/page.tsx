import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Details from "@/components/media/Details";
import {getCurrentUser} from "@/lib/auth";
import {getAnimeId} from "@/lib/data/anime";
import {getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import {getAnimeAiringProgress} from "@/features/calendar/data/animeAiringProgress";
import {getMediaComments} from "@/features/comments/data/comments";
import {getUserAnimeListItem} from "@/lib/data/mediaList";
import {getAnimeStats} from "@/lib/data/mediaStats";
import {getUserFavoriteState} from "@/features/favorites/data/favorites";
import {getMediaReviewCount, getMediaReviews} from "@/features/reviews/data/reviews";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const data = await getAnimeId(Number(id));

    if (!data) {
        return {title: "Аніме не знайдено"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `${title} · Аніме`,
        description: metaDescription(
            data.description,
            `«${title}» — опис, рейтинг, жанри, епізоди, персонажі та рецензії на AniMan.`,
        ),
        path: `/anime/${id}`,
        image: `/api/og/anime/${id}`,
    });
}

export default async function DetailPage({params}: IdPromise) {
    const {id} = await params;
    const animeId = Number(id);
    const data = await getAnimeId(animeId);
    const user = await getCurrentUser();
    const [userListItem, favoriteState] = user
        ? await Promise.all([
            getUserAnimeListItem(user.id, animeId),
            getUserFavoriteState(user.id, "anime", animeId),
        ])
        : [null, {isFavorite: false}];
    const [reviews, reviewCount, stats, airingProgress] = await Promise.all([
        getMediaReviews("anime", animeId, 3, user?.id),
        getMediaReviewCount("anime", animeId),
        getAnimeStats(animeId),
        getAnimeAiringProgress(animeId, new Date()),
    ]);
    const commentPage = await getMediaComments("anime", animeId);

    if (!data) {
        notFound();
    }

    return (
        <main className="min-w-0">
            <Details
                airingProgress={airingProgress}
                data={data}
                capabilities={user?.capabilities}
                isAuthenticated={Boolean(user)}
                comments={commentPage.comments}
                commentHasMore={commentPage.hasMore}
                commentTotalCount={commentPage.totalCount}
                currentUserId={user?.id ?? null}
                isFavorite={favoriteState.isFavorite}
                reviewCount={reviewCount}
                reviews={reviews}
                stats={stats}
                type="anime"
                userListItem={userListItem}
            />
        </main>
    );
}
