import {MAX_EVENT_RECIPIENTS, type NotificationTargetType} from "@animan/contracts";
import {ContentType} from "@/generated/prisma/client";
import type {CommentEntityType} from "@/features/comments/helpers/commentTarget";
import {getMediaTitle} from "@/lib/helpers/display";
import {prisma} from "@/lib/prisma";
import {notificationClient} from "@/lib/services/notificationClient";

// Ядро визначає, кого і про що сповістити, бо коментарі, списки й епізоди належать йому.
// Створює і зберігає сповіщення notification-service.

const EPISODE_NOTIFY_STATUSES = ["Планую", "Дивлюся"];
const EPISODE_WINDOW_MS = 48 * 60 * 60 * 1000;

const ENTITY_TARGET_TYPE: Record<CommentEntityType, NotificationTargetType> = {
    anime: "ANIME",
    manga: "MANGA",
    character: "CHARACTER",
    people: "PEOPLE",
};

async function sendInChunks(
    recipientIds: string[],
    send: (chunk: string[]) => Promise<{created: number}>,
): Promise<number> {
    let created = 0;

    for (let start = 0; start < recipientIds.length; start += MAX_EVENT_RECIPIENTS) {
        created += (await send(recipientIds.slice(start, start + MAX_EVENT_RECIPIENTS))).created;
    }

    return created;
}

/// 1. COMMENT_REPLY: подія після POST /api/comments.
export async function notifyCommentReply(params: {
    replyCommentId: number;
    parentCommentId: number;
    replier: {id: string; nickname: string};
    entityType: CommentEntityType;
    entityId: number;
    content: string;
}): Promise<void> {
    const parent = await prisma.comment.findUnique({
        where: {id: params.parentCommentId},
        select: {userId: true},
    });

    if (!parent) {
        return;
    }

    await notificationClient.commentReply({
        recipientId: parent.userId,
        actor: params.replier,
        commentId: params.replyCommentId,
        targetType: ENTITY_TARGET_TYPE[params.entityType],
        targetId: params.entityId,
        content: params.content,
    });
}

/// 2. ANIME_NEW_EPISODE: для крон-роута/скрипта. Епізод позначається обробленим лише після відповіді сервісу,
/// тож у разі збою його буде оброблено наступного разу (сервіс відкидає повтори).
export async function generateEpisodeNotifications(now: Date): Promise<{episodesProcessed: number; notificationsCreated: number}> {
    const windowStart = new Date(now.getTime() - EPISODE_WINDOW_MS);

    const episodes = await prisma.airingEpisode.findMany({
        where: {
            notified: false,
            airingAt: {lte: now, gte: windowStart},
        },
        select: {
            id: true,
            episode: true,
            animeId: true,
            anime: {select: {titleUa: true, titleRomaji: true}},
        },
    });

    let notificationsCreated = 0;

    for (const episode of episodes) {
        const [listed, faved] = await Promise.all([
            prisma.userAnimeList.findMany({
                where: {animeId: episode.animeId, status: {in: EPISODE_NOTIFY_STATUSES}},
                select: {userId: true},
            }),
            prisma.favorite.findMany({
                where: {targetType: ContentType.ANIME, targetId: episode.animeId},
                select: {userId: true},
            }),
        ]);

        const recipientIds = [...new Set([...listed.map((row) => row.userId), ...faved.map((row) => row.userId)])];

        notificationsCreated += await sendInChunks(recipientIds, (chunk) =>
            notificationClient.newEpisode({
                recipientIds: chunk,
                animeId: episode.animeId,
                animeTitle: getMediaTitle(episode.anime, "Аніме"),
                episode: episode.episode,
            }),
        );

        await prisma.airingEpisode.update({where: {id: episode.id}, data: {notified: true}});
    }

    return {episodesProcessed: episodes.length, notificationsCreated};
}

/// 3. SYSTEM: оголошення для всіх користувачів.
export async function broadcastSystem(title: string, body: string): Promise<{count: number}> {
    const users = await prisma.user.findMany({select: {id: true}});
    const count = await sendInChunks(
        users.map((user) => user.id),
        (recipientIds) => notificationClient.announcement({recipientIds, title, body}),
    );

    return {count};
}
