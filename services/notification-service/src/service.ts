import {
    type AnnouncementEvent,
    type CommentReplyEvent,
    type EventResult,
    type NewEpisodeEvent,
    type NotificationCounts,
    type NotificationPage,
    NOTIFICATIONS_PAGE_SIZE,
    type NotificationTab,
    tabTypes,
    typeToTab,
} from "@animan/contracts";
import type {NotificationRepository} from "./repository";

const SNIPPET_LENGTH = 120;

function snippet(text: string): string {
    const trimmed = text.trim();

    return trimmed.length > SNIPPET_LENGTH ? `${trimmed.slice(0, SNIPPET_LENGTH)}…` : trimmed;
}

export type NotificationService = ReturnType<typeof createNotificationService>;

export function createNotificationService(repository: NotificationRepository) {
    return {
        async list(userId: string, tab: NotificationTab, cursorId?: number): Promise<NotificationPage> {
            const rows = await repository.find({
                userId,
                types: tabTypes(tab),
                beforeId: cursorId,
                take: NOTIFICATIONS_PAGE_SIZE + 1,
            });

            return {
                items: rows
                    .slice(0, NOTIFICATIONS_PAGE_SIZE)
                    .map((row) => ({...row, createdAt: row.createdAt.toISOString()})),
                hasMore: rows.length > NOTIFICATIONS_PAGE_SIZE,
            };
        },

        async counts(userId: string): Promise<NotificationCounts> {
            const counts: NotificationCounts = {all: 0, episode: 0, reply: 0, system: 0};

            for (const group of await repository.countUnreadByType(userId)) {
                counts[typeToTab(group.type)] += group.count;
                counts.all += group.count;
            }

            return counts;
        },

        setRead: (userId: string, id: number, isRead: boolean) => repository.setRead(userId, id, isRead),
        setAllRead: (userId: string) => repository.setAllRead(userId),
        remove: (userId: string, id: number) => repository.remove(userId, id),
        removeAll: (userId: string) => repository.removeAll(userId),

        async commentReply(event: CommentReplyEvent): Promise<EventResult> {
            // Відповідь самому собі сповіщення не створює.
            if (event.recipientId === event.actor.id) {
                return {created: 0};
            }

            const created = await repository.createMany([
                {
                    userId: event.recipientId,
                    type: "COMMENT_REPLY",
                    title: event.actor.nickname,
                    body: snippet(event.content),
                    targetType: event.targetType,
                    targetId: event.targetId,
                    actorId: event.actor.id,
                    commentId: event.commentId,
                },
            ]);

            return {created};
        },

        async newEpisode(event: NewEpisodeEvent): Promise<EventResult> {
            const body = `Епізод ${event.episode}`;
            const userIds = [...new Set(event.recipientIds)];

            if (userIds.length === 0) {
                return {created: 0};
            }

            // Ядро може повторити подію, якщо не дочекалося відповіді: тих, хто вже отримав, пропускаємо.
            const notified = new Set(await repository.findEpisodeRecipients({animeId: event.animeId, body, userIds}));
            const pending = userIds.filter((userId) => !notified.has(userId));

            if (pending.length === 0) {
                return {created: 0};
            }

            const created = await repository.createMany(
                pending.map((userId) => ({
                    userId,
                    type: "ANIME_NEW_EPISODE" as const,
                    title: event.animeTitle,
                    body,
                    targetType: "ANIME" as const,
                    targetId: event.animeId,
                })),
            );

            return {created};
        },

        async announcement(event: AnnouncementEvent): Promise<EventResult> {
            const userIds = [...new Set(event.recipientIds)];

            if (userIds.length === 0) {
                return {created: 0};
            }

            const created = await repository.createMany(
                userIds.map((userId) => ({userId, type: "SYSTEM" as const, title: event.title, body: event.body})),
            );

            return {created};
        },
    };
}
