import {ContentType} from "@/generated/prisma/client";
import {ANIME_LIST_STATUSES, MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {prisma} from "@/lib/prisma";

export type MediaScoreStat = {
    score: number;
    count: number;
};

export type MediaStatusStat = {
    status: string;
    label: string;
    count: number;
};

export type MediaStats = {
    averageScore: number | null;
    scoreCount: number;
    scoreDistribution: MediaScoreStat[];
    listTotalCount: number;
    statusDistribution: MediaStatusStat[];
    reviewCount: number;
    commentCount: number;
    favoriteCount: number;
};

function toScoreDistribution(rows: Array<{ score: number | null; _count: { score: number } }>) {
    const byScore = new Map(
        rows
            .filter((row): row is { score: number; _count: { score: number } } => row.score !== null)
            .map((row) => [row.score, row._count.score])
    );

    return Array.from({length: 10}, (_, index) => {
        const score = index + 1;

        return {
            score,
            count: byScore.get(score) ?? 0,
        };
    });
}

function toStatusDistribution(
    rows: Array<{ status: string; _count: { status: number } }>,
    statuses: readonly { value: string; label: string }[]
) {
    const byStatus = new Map(rows.map((row) => [row.status, row._count.status]));

    return statuses
        .map((status) => ({
            status: status.value,
            label: status.label,
            count: byStatus.get(status.value) ?? 0,
        }))
        .filter((item) => item.count > 0);
}

export async function getAnimeStats(animeId: number): Promise<MediaStats> {
    const [
        scoreAggregate,
        scoreRows,
        statusRows,
        listTotalCount,
        reviewCount,
        commentCount,
        favoriteCount,
    ] = await Promise.all([
        prisma.userAnimeList.aggregate({
            _avg: {score: true},
            _count: {score: true},
            where: {
                animeId,
                score: {not: null},
            },
        }),
        prisma.userAnimeList.groupBy({
            by: ["score"],
            _count: {score: true},
            where: {
                animeId,
                score: {not: null},
            },
        }),
        prisma.userAnimeList.groupBy({
            by: ["status"],
            _count: {status: true},
            where: {animeId},
        }),
        prisma.userAnimeList.count({
            where: {animeId},
        }),
        prisma.review.count({
            where: {animeId},
        }),
        prisma.comment.count({
            where: {animeId},
        }),
        prisma.favorite.count({
            where: {
                targetType: ContentType.ANIME,
                targetId: animeId,
            },
        }),
    ]);

    return {
        averageScore: scoreAggregate._avg.score,
        scoreCount: scoreAggregate._count.score,
        scoreDistribution: toScoreDistribution(scoreRows),
        listTotalCount,
        statusDistribution: toStatusDistribution(statusRows, ANIME_LIST_STATUSES),
        reviewCount,
        commentCount,
        favoriteCount,
    };
}

export async function getMangaStats(mangaId: number): Promise<MediaStats> {
    const [
        scoreAggregate,
        scoreRows,
        statusRows,
        listTotalCount,
        reviewCount,
        commentCount,
        favoriteCount,
    ] = await Promise.all([
        prisma.userMangaList.aggregate({
            _avg: {score: true},
            _count: {score: true},
            where: {
                mangaId,
                score: {not: null},
            },
        }),
        prisma.userMangaList.groupBy({
            by: ["score"],
            _count: {score: true},
            where: {
                mangaId,
                score: {not: null},
            },
        }),
        prisma.userMangaList.groupBy({
            by: ["status"],
            _count: {status: true},
            where: {mangaId},
        }),
        prisma.userMangaList.count({
            where: {mangaId},
        }),
        prisma.review.count({
            where: {mangaId},
        }),
        prisma.comment.count({
            where: {mangaId},
        }),
        prisma.favorite.count({
            where: {
                targetType: ContentType.MANGA,
                targetId: mangaId,
            },
        }),
    ]);

    return {
        averageScore: scoreAggregate._avg.score,
        scoreCount: scoreAggregate._count.score,
        scoreDistribution: toScoreDistribution(scoreRows),
        listTotalCount,
        statusDistribution: toStatusDistribution(statusRows, MANGA_LIST_STATUSES),
        reviewCount,
        commentCount,
        favoriteCount,
    };
}
