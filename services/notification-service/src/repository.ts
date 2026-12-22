import {PrismaPg} from "@prisma/adapter-pg";
import type {NotificationRecord, NotificationTargetType, NotificationType} from "@animan/contracts";
import {PrismaClient} from "./generated/prisma/client";

export type NewNotification = {
    userId: string;
    type: NotificationType;
    title: string;
    body: string;
    targetType?: NotificationTargetType;
    targetId?: number;
    actorId?: string;
    commentId?: number;
};

export type StoredNotification = Omit<NotificationRecord, "createdAt"> & {createdAt: Date};

/// Доступ до сховища. Логіка сервісу не залежить від Prisma, тому в тестах підставляється сховище в пам'яті.
export interface NotificationRepository {
    find(params: {userId: string; types: NotificationType[] | null; beforeId?: number; take: number}): Promise<StoredNotification[]>;
    countUnreadByType(userId: string): Promise<{type: NotificationType; count: number}[]>;
    setRead(userId: string, id: number, isRead: boolean): Promise<void>;
    setAllRead(userId: string): Promise<void>;
    remove(userId: string, id: number): Promise<void>;
    removeAll(userId: string): Promise<void>;
    createMany(items: NewNotification[]): Promise<number>;
    findEpisodeRecipients(params: {animeId: number; body: string; userIds: string[]}): Promise<string[]>;
    close(): Promise<void>;
}

const SELECT = {
    id: true,
    type: true,
    title: true,
    body: true,
    targetType: true,
    targetId: true,
    actorId: true,
    isRead: true,
    createdAt: true,
} as const;

export function createPrismaRepository(databaseUrl: string): NotificationRepository {
    const prisma = new PrismaClient({
        adapter: new PrismaPg({connectionString: databaseUrl}),
        log: ["warn", "error"],
    });

    return {
        find: ({userId, types, beforeId, take}) =>
            prisma.notification.findMany({
                where: {
                    userId,
                    ...(types ? {type: {in: types}} : {}),
                    ...(beforeId ? {id: {lt: beforeId}} : {}),
                },
                orderBy: {id: "desc"},
                take,
                select: SELECT,
            }),
        async countUnreadByType(userId) {
            const groups = await prisma.notification.groupBy({
                by: ["type"],
                where: {userId, isRead: false},
                _count: {_all: true},
            });

            return groups.map((group) => ({type: group.type, count: group._count._all}));
        },
        async setRead(userId, id, isRead) {
            await prisma.notification.updateMany({where: {id, userId}, data: {isRead}});
        },
        async setAllRead(userId) {
            await prisma.notification.updateMany({where: {userId, isRead: false}, data: {isRead: true}});
        },
        async remove(userId, id) {
            await prisma.notification.deleteMany({where: {id, userId}});
        },
        async removeAll(userId) {
            await prisma.notification.deleteMany({where: {userId}});
        },
        async createMany(items) {
            const result = await prisma.notification.createMany({data: items});

            return result.count;
        },
        async findEpisodeRecipients({animeId, body, userIds}) {
            const rows = await prisma.notification.findMany({
                where: {
                    type: "ANIME_NEW_EPISODE",
                    targetType: "ANIME",
                    targetId: animeId,
                    body,
                    userId: {in: userIds},
                },
                select: {userId: true},
            });

            return rows.map((row) => row.userId);
        },
        close: () => prisma.$disconnect(),
    };
}
