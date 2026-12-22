import {animeCardSelect, mangaCardSelect} from "@/types/payloads";
import {ANIME_LIST_STATUSES, MANGA_LIST_STATUSES} from "@/lib/helpers/mediaList";
import {prisma} from "@/lib/prisma";
import {withServiceFallback} from "@/lib/services/serviceFallback";
import {getUserRecommendations} from "@/features/recommendations/data/recommendations";
import type {RecommendationItem} from "@/features/recommendations/data/recommendationTypes";

const HOME_POOL_LIMIT = 18;
const HOME_VISIBLE_LIMIT = 6;
const HOME_QUICK_RECS_LIMIT = 6;

function pickRandomItems<T>(items: T[], limit = HOME_VISIBLE_LIMIT) {
    const nextItems = [...items];

    for (let index = nextItems.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [nextItems[index], nextItems[randomIndex]] = [nextItems[randomIndex], nextItems[index]];
    }

    return nextItems.slice(0, limit);
}

export async function getHomeOngoingAnime() {
    const anime = await prisma.anime.findMany({
        orderBy: [
            {userAnimeLists: {_count: "desc"}},
            {dateRelease: "desc"},
            {id: "asc"},
        ],
        select: animeCardSelect,
        take: HOME_POOL_LIMIT,
        where: {
            status: "Виходить",
        },
    });

    return pickRandomItems(anime);
}

export async function getHomePublishingManga() {
    const manga = await prisma.manga.findMany({
        orderBy: [
            {userMangaLists: {_count: "desc"}},
            {dateRelease: "desc"},
            {id: "asc"},
        ],
        select: mangaCardSelect,
        take: HOME_POOL_LIMIT,
        where: {
            status: "Випускається",
        },
    });

    return pickRandomItems(manga);
}

function toStatusSummary(
    rows: Array<{status: string; _count: {status: number}}>,
    statuses: readonly {value: string; label: string}[]
) {
    const countByStatus = new Map(rows.map((row) => [row.status, row._count.status]));

    return statuses
        .map((status) => ({
            label: status.label,
            value: status.value,
            count: countByStatus.get(status.value) ?? 0,
        }));
}

export async function getHomeQuickRecommendations(userId: string): Promise<RecommendationItem[]> {
    const result = await withServiceFallback(() => getUserRecommendations(userId), null);

    if (!result?.stats.hasEnoughData) {
        return [];
    }

    // Mix anime + manga and take the strongest matches by raw recommendation score.
    return [...result.anime, ...result.manga]
        .sort((left, right) => right.score - left.score)
        .slice(0, HOME_QUICK_RECS_LIMIT);
}

export async function getHomeUserSummary(userId: string) {
    const [animeRows, mangaRows, animeTotal, mangaTotal] = await Promise.all([
        prisma.userAnimeList.groupBy({
            by: ["status"],
            _count: {status: true},
            where: {userId},
        }),
        prisma.userMangaList.groupBy({
            by: ["status"],
            _count: {status: true},
            where: {userId},
        }),
        prisma.userAnimeList.count({
            where: {userId},
        }),
        prisma.userMangaList.count({
            where: {userId},
        }),
    ]);

    return {
        anime: {
            total: animeTotal,
            statuses: toStatusSummary(animeRows, ANIME_LIST_STATUSES),
        },
        manga: {
            total: mangaTotal,
            statuses: toStatusSummary(mangaRows, MANGA_LIST_STATUSES),
        },
    };
}
