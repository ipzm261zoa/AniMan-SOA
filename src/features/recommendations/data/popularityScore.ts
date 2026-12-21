export type PopularityStats = {
    listCount: number;
    favoriteCount: number;
    reviewCount: number;
    commentCount: number;
};

export type PopularityContext = {
    maxListCount: number;
    maxFavoriteCount: number;
    maxReviewCount: number;
    maxCommentCount: number;
};

function normalizeCount(value: number, maxValue: number) {
    if (value <= 0 || maxValue <= 0) {
        return 0;
    }

    return Math.log1p(value) / Math.log1p(maxValue);
}

export function createPopularityContext(items: PopularityStats[]): PopularityContext {
    return {
        maxListCount: Math.max(0, ...items.map((item) => item.listCount)),
        maxFavoriteCount: Math.max(0, ...items.map((item) => item.favoriteCount)),
        maxReviewCount: Math.max(0, ...items.map((item) => item.reviewCount)),
        maxCommentCount: Math.max(0, ...items.map((item) => item.commentCount)),
    };
}

export function getPopularityScore(stats: PopularityStats, context: PopularityContext) {
    const listScore = normalizeCount(stats.listCount, context.maxListCount);
    const favoriteScore = normalizeCount(stats.favoriteCount, context.maxFavoriteCount);
    const reviewScore = normalizeCount(stats.reviewCount, context.maxReviewCount);
    const commentScore = normalizeCount(stats.commentCount, context.maxCommentCount);

    return listScore * 0.4
        + favoriteScore * 0.3
        + reviewScore * 0.15
        + commentScore * 0.15;
}
