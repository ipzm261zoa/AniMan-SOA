import type {NotificationRepository, StoredNotification} from "../src/repository";

type Row = StoredNotification & {userId: string; commentId: number | null};

/// Сховище в пам'яті з тією самою поведінкою, що й Prisma-реалізація.
export function createMemoryRepository(): NotificationRepository & {rows: Row[]} {
    let rows: Row[] = [];
    let nextId = 1;

    return {
        get rows() {
            return rows;
        },
        async find({userId, types, beforeId, take}) {
            return rows
                .filter((row) => row.userId === userId && (!types || types.includes(row.type)) && (!beforeId || row.id < beforeId))
                .sort((a, b) => b.id - a.id)
                .slice(0, take)
                .map(({userId: _userId, commentId: _commentId, ...row}) => row);
        },
        async countUnreadByType(userId) {
            const counts = new Map<Row["type"], number>();

            for (const row of rows) {
                if (row.userId === userId && !row.isRead) {
                    counts.set(row.type, (counts.get(row.type) ?? 0) + 1);
                }
            }

            return [...counts].map(([type, count]) => ({type, count}));
        },
        async setRead(userId, id, isRead) {
            rows = rows.map((row) => (row.userId === userId && row.id === id ? {...row, isRead} : row));
        },
        async setAllRead(userId) {
            rows = rows.map((row) => (row.userId === userId ? {...row, isRead: true} : row));
        },
        async remove(userId, id) {
            rows = rows.filter((row) => row.userId !== userId || row.id !== id);
        },
        async removeAll(userId) {
            rows = rows.filter((row) => row.userId !== userId);
        },
        async createMany(items) {
            for (const item of items) {
                rows.push({
                    id: nextId++,
                    userId: item.userId,
                    type: item.type,
                    title: item.title,
                    body: item.body,
                    targetType: item.targetType ?? null,
                    targetId: item.targetId ?? null,
                    actorId: item.actorId ?? null,
                    commentId: item.commentId ?? null,
                    isRead: false,
                    createdAt: new Date("2026-12-22T00:00:00.000Z"),
                });
            }

            return items.length;
        },
        async findEpisodeRecipients({animeId, body, userIds}) {
            return rows
                .filter((row) => row.type === "ANIME_NEW_EPISODE" && row.targetId === animeId && row.body === body && userIds.includes(row.userId))
                .map((row) => row.userId);
        },
        async close() {},
    };
}
