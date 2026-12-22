import type {NotificationCounts, NotificationRecord, NotificationTab} from "@animan/contracts";
import {getImageSrc} from "@/lib/helpers/display";
import {prisma} from "@/lib/prisma";
import {notificationClient} from "@/lib/services/notificationClient";

export type {NotificationCounts} from "@animan/contracts";

export type NotificationListItem = {
    status: string;
    episodes: number;
    score: number | null;
    note: string | null;
};

export type NotificationItem = Omit<NotificationRecord, "actorId"> & {
    actor: {nickname: string; imageUrl: string | null} | null;
    // Збагачення лише для ANIME_NEW_EPISODE.
    episode: {
        animeId: number;
        poster: string;
        kind: string;
        year: number | null;
        rating: string | null;
        totalEpisodes: number | null;
        studio: string | null;
        genres: string[];
        listItem: NotificationListItem | null;
    } | null;
};

const isEpisode = (row: NotificationRecord): row is NotificationRecord & {targetId: number} =>
    row.type === "ANIME_NEW_EPISODE" && Boolean(row.targetId);

async function loadEpisodes(userId: string, rows: NotificationRecord[]) {
    const animeIds = [...new Set(rows.filter(isEpisode).map((row) => row.targetId))];

    if (animeIds.length === 0) {
        return new Map<number, NonNullable<NotificationItem["episode"]>>();
    }

    const [animes, listItems] = await Promise.all([
        prisma.anime.findMany({
            where: {id: {in: animeIds}},
            select: {
                id: true,
                imageUrl: true,
                episodes: true,
                kind: true,
                rating: true,
                dateRelease: true,
                studios: {select: {name: true}},
                genres: {select: {genre: {select: {name: true}}}},
            },
        }),
        prisma.userAnimeList.findMany({
            where: {userId, animeId: {in: animeIds}},
            select: {animeId: true, status: true, episodes: true, score: true, note: true},
        }),
    ]);

    const listMap = new Map(listItems.map(({animeId, ...item}) => [animeId, item]));

    return new Map(
        animes.map((anime) => [
            anime.id,
            {
                animeId: anime.id,
                poster: getImageSrc(anime),
                kind: anime.kind,
                year: anime.dateRelease ? anime.dateRelease.getFullYear() : null,
                rating: anime.rating,
                totalEpisodes: anime.episodes,
                studio: anime.studios?.name ?? null,
                genres: anime.genres.map((genreLink) => genreLink.genre.name),
                listItem: listMap.get(anime.id) ?? null,
            },
        ]),
    );
}

async function loadActors(rows: NotificationRecord[]) {
    const actorIds = [...new Set(rows.flatMap((row) => row.actorId ?? []))];

    if (actorIds.length === 0) {
        return new Map<string, NonNullable<NotificationItem["actor"]>>();
    }

    const users = await prisma.user.findMany({
        where: {id: {in: actorIds}},
        select: {id: true, nickname: true, imageUrl: true},
    });

    return new Map(users.map(({id, ...actor}) => [id, actor]));
}

/// Сервіс віддає самі сповіщення, а дані про аніме, список і автора додає ядро.
export async function getNotifications(
    userId: string,
    options?: {tab?: NotificationTab; cursorId?: number},
): Promise<{notifications: NotificationItem[]; hasMore: boolean}> {
    const {items, hasMore} = await notificationClient.list(userId, {
        tab: options?.tab ?? "all",
        cursorId: options?.cursorId,
    });
    const [episodes, actors] = await Promise.all([loadEpisodes(userId, items), loadActors(items)]);

    return {
        notifications: items.map((row) => {
            const {actorId, ...notification} = row;

            return {
                ...notification,
                actor: actorId ? actors.get(actorId) ?? null : null,
                episode: isEpisode(row) ? episodes.get(row.targetId) ?? null : null,
            };
        }),
        hasMore,
    };
}

export function getNotificationCounts(userId: string): Promise<NotificationCounts> {
    return notificationClient.counts(userId);
}

/// Лічильник для шапки: вона є на кожній сторінці, тому збій сервісу не має її ламати.
export async function getUnreadCount(userId: string): Promise<number> {
    try {
        return (await notificationClient.counts(userId)).all;
    } catch (error) {
        console.error("Не вдалося отримати лічильник сповіщень", error);

        return 0;
    }
}

export const markRead = (userId: string, id: number, isRead = true) => notificationClient.setRead(userId, id, isRead);
export const markAllRead = (userId: string) => notificationClient.setAllRead(userId);
export const deleteNotification = (userId: string, id: number) => notificationClient.remove(userId, id);
export const deleteAllNotifications = (userId: string) => notificationClient.removeAll(userId);
