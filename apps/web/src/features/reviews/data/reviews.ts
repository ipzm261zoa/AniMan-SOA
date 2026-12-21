import {prisma} from "@/lib/prisma";
import {isReviewSentiment} from "@/features/reviews/helpers/reviews";

export type MediaType = "anime" | "manga";

type ReviewReactionCountRow = {
    reviewId: number;
    value: number;
    count: number;
};

type ReviewUserReactionRow = {
    reviewId: number;
    value: number;
};

type ReviewCommentCountRow = {
    reviewId: number;
    count: number;
};

async function getReviewReactions(reviewIds: number[], currentUserId?: string | null) {
    const empty = new Map<number, {likes: number; dislikes: number; currentUserReaction: 1 | -1 | null}>();

    if (reviewIds.length === 0) {
        return empty;
    }

    const idsSql = reviewIds.join(",");
    const [counts, userReactions] = await Promise.all([
        prisma.$queryRawUnsafe<ReviewReactionCountRow[]>(
            `SELECT "reviewId", "value", COUNT(*)::int AS "count"
             FROM "ReviewReaction"
             WHERE "reviewId" IN (${idsSql})
             GROUP BY "reviewId", "value"`,
        ),
        currentUserId
            ? prisma.$queryRawUnsafe<ReviewUserReactionRow[]>(
                `SELECT "reviewId", "value"
                 FROM "ReviewReaction"
                 WHERE "reviewId" IN (${idsSql}) AND "userId" = $1`,
                currentUserId,
            )
            : Promise.resolve([]),
    ]);

    const reactions = new Map<number, {likes: number; dislikes: number; currentUserReaction: 1 | -1 | null}>();

    for (const reviewId of reviewIds) {
        reactions.set(reviewId, {
            likes: 0,
            dislikes: 0,
            currentUserReaction: null,
        });
    }

    for (const row of counts) {
        const reaction = reactions.get(row.reviewId);

        if (!reaction) {
            continue;
        }

        if (row.value === 1) {
            reaction.likes = row.count;
        } else if (row.value === -1) {
            reaction.dislikes = row.count;
        }
    }

    for (const row of userReactions) {
        const reaction = reactions.get(row.reviewId);

        if (!reaction) {
            continue;
        }

        reaction.currentUserReaction = row.value === 1 ? 1 : -1;
    }

    return reactions;
}

async function getReviewCommentCounts(reviewIds: number[]) {
    const counts = new Map<number, number>();

    if (reviewIds.length === 0) {
        return counts;
    }

    const idsSql = reviewIds.join(",");
    const rows = await prisma.$queryRawUnsafe<ReviewCommentCountRow[]>(
        `SELECT "reviewId", COUNT(*)::int AS "count"
         FROM "Comment"
         WHERE "reviewId" IN (${idsSql})
         GROUP BY "reviewId"`,
    );

    for (const reviewId of reviewIds) {
        counts.set(reviewId, 0);
    }

    for (const row of rows) {
        counts.set(row.reviewId, row.count);
    }

    return counts;
}

export async function getMediaReviews(type: MediaType, mediaId: number, limit?: number, currentUserId?: string | null) {
    const reviews = await prisma.review.findMany({
        where: type === "anime" ? {animeId: mediaId} : {mangaId: mediaId},
        orderBy: {updatedAt: "desc"},
        take: limit,
        select: {
            id: true,
            userId: true,
            title: true,
            content: true,
            score: true,
            createdAt: true,
            updatedAt: true,
            user: {
                select: {
                    nickname: true,
                    imageUrl: true,
                },
            },
        },
    });
    const reviewIds = reviews.map((review) => review.id);
    const [reactions, commentCounts] = await Promise.all([
        getReviewReactions(reviewIds, currentUserId),
        getReviewCommentCounts(reviewIds),
    ]);

    return reviews.map((review) => ({
        id: review.id,
        userId: review.userId,
        sentiment: isReviewSentiment(review.title) ? review.title : null,
        content: review.content,
        score: review.score,
        user: review.user,
        commentCount: commentCounts.get(review.id) ?? 0,
        reactions: reactions.get(review.id) ?? {
            likes: 0,
            dislikes: 0,
            currentUserReaction: null,
        },
        createdAt: review.createdAt.toISOString(),
        updatedAt: review.updatedAt.toISOString(),
    }));
}

export type MediaReview = Awaited<ReturnType<typeof getMediaReviews>>[number];

export async function getReviewDetail(reviewId: number, currentUserId?: string | null) {
    const review = await prisma.review.findUnique({
        where: {id: reviewId},
        select: {
            id: true,
            userId: true,
            title: true,
            content: true,
            score: true,
            animeId: true,
            mangaId: true,
            createdAt: true,
            updatedAt: true,
            anime: {
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                },
            },
            manga: {
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                },
            },
            user: {
                select: {
                    nickname: true,
                    imageUrl: true,
                },
            },
        },
    });

    if (!review) {
        return null;
    }

    const reactions = await getReviewReactions([review.id], currentUserId);
    const commentCounts = await getReviewCommentCounts([review.id]);

    return {
        id: review.id,
        userId: review.userId,
        sentiment: isReviewSentiment(review.title) ? review.title : null,
        content: review.content,
        score: review.score,
        animeId: review.animeId,
        mangaId: review.mangaId,
        mediaType: review.animeId ? "anime" as const : "manga" as const,
        mediaId: review.animeId ?? review.mangaId ?? 0,
        mediaTitle: review.anime
            ? review.anime.titleUa || review.anime.titleRomaji
            : review.manga?.titleUa || review.manga?.titleRomaji || "Твір",
        user: review.user,
        commentCount: commentCounts.get(review.id) ?? 0,
        reactions: reactions.get(review.id) ?? {
            likes: 0,
            dislikes: 0,
            currentUserReaction: null,
        },
        createdAt: review.createdAt.toISOString(),
        updatedAt: review.updatedAt.toISOString(),
    };
}

export async function getMediaReviewCount(type: MediaType, mediaId: number) {
    return prisma.review.count({
        where: type === "anime" ? {animeId: mediaId} : {mangaId: mediaId},
    });
}

export async function getUserMediaReview(userId: string, type: MediaType, mediaId: number) {
    const review = await prisma.review.findFirst({
        where: type === "anime" ? {userId, animeId: mediaId} : {userId, mangaId: mediaId},
        select: {
            id: true,
            title: true,
            content: true,
            score: true,
        },
    });

    if (!review) {
        return null;
    }

    return {
        id: review.id,
        sentiment: isReviewSentiment(review.title) ? review.title : null,
        content: review.content,
        score: review.score,
    };
}
