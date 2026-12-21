import type {ContentType, NotificationType} from "@/generated/prisma/client";
import {type NotificationTab, tabTypes, typeToTab} from "@/features/notifications/helpers/notificationTabs";
import {getImageSrc} from "@/lib/helpers/display";
import {prisma} from "@/lib/prisma";

export const NOTIFICATIONS_PAGE_SIZE = 20;

export type NotificationListItem = {
    status: string;
    episodes: number;
    score: number | null;
    note: string | null;
};

export type NotificationItem = {
    id: number;
    type: NotificationType;
    title: string | null;
    body: string | null;
    targetType: ContentType | null;
    targetId: number | null;
    isRead: boolean;
    createdAt: string;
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

export type NotificationCounts = {all: number; episode: number; reply: number; system: number};

export async function getNotifications(
    userId: string,
    options?: {tab?: NotificationTab; cursorId?: number},
): Promise<{notifications: NotificationItem[]; hasMore: boolean}> {
    const tab = options?.tab ?? "all";
    const cursorId = options?.cursorId;
    const types = tabTypes(tab);

    const rows = await prisma.notification.findMany({
        where: {
            userId,
            ...(types ? {type: {in: types}} : {}),
            ...(cursorId && cursorId > 0 ? {id: {lt: cursorId}} : {}),
        },
        orderBy: {id: "desc"},
        take: NOTIFICATIONS_PAGE_SIZE + 1,
        select: {
            id: true,
            type: true,
            title: true,
            body: true,
            targetType: true,
            targetId: true,
            isRead: true,
            createdAt: true,
            actor: {select: {nickname: true, imageUrl: true}},
        },
    });

    const hasMore = rows.length > NOTIFICATIONS_PAGE_SIZE;
    const page = rows.slice(0, NOTIFICATIONS_PAGE_SIZE);

    const animeIds = [
        ...new Set(
            page.filter((row) => row.type === "ANIME_NEW_EPISODE" && row.targetId).map((row) => row.targetId as number),
        ),
    ];

    const [animes, listItems] =
        animeIds.length > 0
            ? await Promise.all([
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
            ])
            : [[], []];

    const animeMap = new Map(animes.map((anime) => [anime.id, anime]));
    const listMap = new Map(listItems.map((item) => [item.animeId, item]));

    const notifications: NotificationItem[] = page.map((row) => {
        let episode: NotificationItem["episode"] = null;

        if (row.type === "ANIME_NEW_EPISODE" && row.targetId) {
            const anime = animeMap.get(row.targetId);

            if (anime) {
                const listItem = listMap.get(row.targetId);
                episode = {
                    animeId: anime.id,
                    poster: getImageSrc(anime),
                    kind: anime.kind,
                    year: anime.dateRelease ? anime.dateRelease.getFullYear() : null,
                    rating: anime.rating,
                    totalEpisodes: anime.episodes,
                    studio: anime.studios?.name ?? null,
                    genres: anime.genres.map((genreLink) => genreLink.genre.name),
                    listItem: listItem
                        ? {status: listItem.status, episodes: listItem.episodes, score: listItem.score, note: listItem.note}
                        : null,
                };
            }
        }

        return {
            id: row.id,
            type: row.type,
            title: row.title,
            body: row.body,
            targetType: row.targetType,
            targetId: row.targetId,
            isRead: row.isRead,
            createdAt: row.createdAt.toISOString(),
            actor: row.actor,
            episode,
        };
    });

    return {notifications, hasMore};
}

export async function getNotificationCounts(userId: string): Promise<NotificationCounts> {
    const grouped = await prisma.notification.groupBy({
        by: ["type"],
        where: {userId, isRead: false},
        _count: {_all: true},
    });

    const counts: NotificationCounts = {all: 0, episode: 0, reply: 0, system: 0};

    for (const group of grouped) {
        const amount = group._count._all;
        counts[typeToTab(group.type)] += amount;
        counts.all += amount;
    }

    return counts;
}

export function getUnreadCount(userId: string) {
    return prisma.notification.count({where: {userId, isRead: false}});
}

export async function markRead(userId: string, id: number, isRead = true) {
    await prisma.notification.updateMany({where: {id, userId}, data: {isRead}});
}

export async function markAllRead(userId: string) {
    await prisma.notification.updateMany({where: {userId, isRead: false}, data: {isRead: true}});
}

export async function deleteNotification(userId: string, id: number) {
    await prisma.notification.deleteMany({where: {id, userId}});
}

export async function deleteAllNotifications(userId: string) {
    await prisma.notification.deleteMany({where: {userId}});
}
