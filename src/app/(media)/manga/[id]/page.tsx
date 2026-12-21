import type {Metadata} from "next";
import {notFound} from "next/navigation";
import Details from "@/components/media/Details";
import {getCurrentUser} from "@/lib/auth";
import {getMediaComments} from "@/features/comments/data/comments";
import {getMangaId} from "@/lib/data/manga";
import {getUserMangaListItem} from "@/lib/data/mediaList";
import {getMangaStats} from "@/lib/data/mediaStats";
import {getUserFavoriteState} from "@/features/favorites/data/favorites";
import {getMediaReviewCount, getMediaReviews} from "@/features/reviews/data/reviews";
import {getMediaTitle} from "@/lib/helpers/display";
import {buildMetadata, metaDescription} from "@/lib/helpers/metadata";
import {IdPromise} from "@/types/interfaces";

export async function generateMetadata({params}: IdPromise): Promise<Metadata> {
    const {id} = await params;
    const data = await getMangaId(Number(id));

    if (!data) {
        return {title: "Манга не знайдена"};
    }

    const title = getMediaTitle(data);

    return buildMetadata({
        title: `${title} · Манга`,
        description: metaDescription(
            data.description,
            `«${title}» — опис, рейтинг, жанри, томи, глави, персонажі та рецензії на AniMan.`,
        ),
        path: `/manga/${id}`,
        image: `/api/og/manga/${id}`,
    });
}

export default async function DetailPage({params}: IdPromise) {
    const {id} = await params;
    const mangaId = Number(id);
    const data = await getMangaId(mangaId);
    const user = await getCurrentUser();
    const [userListItem, favoriteState] = user
        ? await Promise.all([
            getUserMangaListItem(user.id, mangaId),
            getUserFavoriteState(user.id, "manga", mangaId),
        ])
        : [null, {isFavorite: false}];
    const [reviews, reviewCount, stats] = await Promise.all([
        getMediaReviews("manga", mangaId, 3, user?.id),
        getMediaReviewCount("manga", mangaId),
        getMangaStats(mangaId),
    ]);
    const commentPage = await getMediaComments("manga", mangaId);

    if (!data) {
        notFound();
    }

    return (
        <main className="min-w-0">
            <Details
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
                type="manga"
                userListItem={userListItem}
            />
        </main>
    );
}
