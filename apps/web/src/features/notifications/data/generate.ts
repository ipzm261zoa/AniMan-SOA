import {ContentType, NotificationType} from "@/generated/prisma/client";
import type {CommentEntityType} from "@/features/comments/helpers/commentTarget";
import {prisma} from "@/lib/prisma";

const EPISODE_NOTIFY_STATUSES = ["Планую", "Дивлюся"];
const EPISODE_WINDOW_MS = 48 * 60 * 60 * 1000;

const ENTITY_CONTENT_TYPE: Record<CommentEntityType, ContentType> = {
    anime: ContentType.ANIME,
    manga: ContentType.MANGA,
    character: ContentType.CHARACTER,
    people: ContentType.PEOPLE,
};

function snippet(text: string, max = 120): string {
    const trimmed = text.trim();
    return trimmed.length > max ? `${trimmed.slice(0, max)}…` : trimmed;
}

/// 1. COMMENT_REPLY — синхронно з POST /api/comments. Best-effort.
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

    if (!parent || parent.userId === params.replier.id) {
        return;
    }

    await prisma.notification.create({
        data: {
            userId: parent.userId,
            type: NotificationType.COMMENT_REPLY,
            title: params.replier.nickname,
            body: snippet(params.content),
            targetType: ENTITY_CONTENT_TYPE[params.entityType],
            targetId: params.entityId,
            actorId: params.replier.id,
            commentId: params.replyCommentId,
        },
    });
}

/// 2. ANIME_NEW_EPISODE — DB-only, для крон-роута/скрипта. Ідемпотентно (notified).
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

        if (recipientIds.length > 0) {
            const title = episode.anime.titleUa ?? episode.anime.titleRomaji;

            await prisma.notification.createMany({
                data: recipientIds.map((userId) => ({
                    userId,
                    type: NotificationType.ANIME_NEW_EPISODE,
                    title,
                    body: `Епізод ${episode.episode}`,
                    targetType: ContentType.ANIME,
                    targetId: episode.animeId,
                })),
            });

            notificationsCreated += recipientIds.length;
        }

        await prisma.airingEpisode.update({where: {id: episode.id}, data: {notified: true}});
    }

    return {episodesProcessed: episodes.length, notificationsCreated};
}

/// 3. SYSTEM — розсилка всім (fan-out на запис).
export async function broadcastSystem(title: string, body: string): Promise<{count: number}> {
    const users = await prisma.user.findMany({select: {id: true}});

    await prisma.notification.createMany({
        data: users.map((user) => ({
            userId: user.id,
            type: NotificationType.SYSTEM,
            title,
            body,
        })),
    });

    return {count: users.length};
}
