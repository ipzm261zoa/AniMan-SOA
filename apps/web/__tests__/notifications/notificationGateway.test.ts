import {MAX_EVENT_RECIPIENTS} from "@animan/contracts";
import {beforeEach, describe, expect, it, vi} from "vitest";

const {prisma, client} = vi.hoisted(() => ({
    prisma: {
        anime: {findMany: vi.fn()},
        userAnimeList: {findMany: vi.fn()},
        user: {findMany: vi.fn()},
        comment: {findUnique: vi.fn()},
        favorite: {findMany: vi.fn()},
        airingEpisode: {findMany: vi.fn(), update: vi.fn()},
    },
    client: {list: vi.fn(), counts: vi.fn(), commentReply: vi.fn(), newEpisode: vi.fn(), announcement: vi.fn()},
}));

vi.mock("@/lib/prisma", () => ({prisma}));
vi.mock("@/lib/services/notificationClient", () => ({notificationClient: client}));

const {broadcastSystem, generateEpisodeNotifications, notifyCommentReply} = await import("@/features/notifications/data/generate");
const {getNotifications, getUnreadCount} = await import("@/features/notifications/data/notifications");

const record = {
    id: 1, type: "SYSTEM", title: "t", body: "b", targetType: null, targetId: null, actorId: null, isRead: false,
    createdAt: "2026-12-22T00:00:00.000Z",
};

beforeEach(() => vi.resetAllMocks());

describe("getNotifications", () => {
    it("доповнює сповіщення даними ядра", async () => {
        client.list.mockResolvedValue({
            items: [
                {...record, id: 3, type: "ANIME_NEW_EPISODE", targetType: "ANIME", targetId: 139},
                {...record, id: 2, type: "COMMENT_REPLY", actorId: "u2"},
                record,
            ],
            hasMore: true,
        });
        prisma.anime.findMany.mockResolvedValue([{
            id: 139, imageUrl: "poster.jpg", episodes: 220, kind: "TV", rating: null,
            dateRelease: new Date("2002-10-03"), studios: {name: "Pierrot"}, genres: [{genre: {name: "Пригоди"}}],
        }]);
        prisma.userAnimeList.findMany.mockResolvedValue([{animeId: 139, status: "Дивлюся", episodes: 5, score: null, note: null}]);
        prisma.user.findMany.mockResolvedValue([{id: "u2", nickname: "Naruto", imageUrl: null}]);

        const {notifications, hasMore} = await getNotifications("u1", {tab: "all", cursorId: 9});

        expect(client.list).toHaveBeenCalledWith("u1", {tab: "all", cursorId: 9});
        expect(hasMore).toBe(true);
        expect(notifications[0].episode).toEqual({
            animeId: 139, poster: "poster.jpg", kind: "TV", year: 2002, rating: null, totalEpisodes: 220,
            studio: "Pierrot", genres: ["Пригоди"], listItem: {status: "Дивлюся", episodes: 5, score: null, note: null},
        });
        expect(notifications[1].actor).toEqual({nickname: "Naruto", imageUrl: null});
        expect(notifications[2]).toMatchObject({actor: null, episode: null});
        expect(notifications[1]).not.toHaveProperty("actorId");
    });

    it("без епізодів і авторів до бази ядра не звертається", async () => {
        client.list.mockResolvedValue({items: [record], hasMore: false});
        await getNotifications("u1");
        expect(prisma.anime.findMany).not.toHaveBeenCalled();
        expect(prisma.user.findMany).not.toHaveBeenCalled();
    });
});

it("збій сервісу не ламає лічильник у шапці", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    client.counts.mockRejectedValue(new Error("down"));
    await expect(getUnreadCount("u1")).resolves.toBe(0);
});

describe("події", () => {
    it("відповідь на коментар надсилає автору батьківського коментаря", async () => {
        prisma.comment.findUnique.mockResolvedValue({userId: "u1"});
        await notifyCommentReply({
            replyCommentId: 7, parentCommentId: 3, replier: {id: "u2", nickname: "Naruto"},
            entityType: "character", entityId: 5, content: "Згоден",
        });
        expect(client.commentReply).toHaveBeenCalledWith({
            recipientId: "u1", actor: {id: "u2", nickname: "Naruto"}, commentId: 7,
            targetType: "CHARACTER", targetId: 5, content: "Згоден",
        });
    });

    it("епізод позначає обробленим лише після відповіді сервісу", async () => {
        prisma.airingEpisode.findMany.mockResolvedValue([{id: 1, episode: 5, animeId: 139, anime: {titleUa: "Наруто", titleRomaji: "Naruto"}}]);
        prisma.userAnimeList.findMany.mockResolvedValue([{userId: "u1"}]);
        prisma.favorite.findMany.mockResolvedValue([{userId: "u1"}, {userId: "u2"}]);

        client.newEpisode.mockRejectedValueOnce(new Error("down"));
        await expect(generateEpisodeNotifications(new Date())).rejects.toThrow("down");
        expect(prisma.airingEpisode.update).not.toHaveBeenCalled();

        client.newEpisode.mockResolvedValueOnce({created: 2});
        await expect(generateEpisodeNotifications(new Date())).resolves.toEqual({episodesProcessed: 1, notificationsCreated: 2});
        expect(client.newEpisode).toHaveBeenLastCalledWith({recipientIds: ["u1", "u2"], animeId: 139, animeTitle: "Наруто", episode: 5});
        expect(prisma.airingEpisode.update).toHaveBeenCalledOnce();
    });

    it("велику розсилку ділить на частини", async () => {
        prisma.user.findMany.mockResolvedValue(Array.from({length: MAX_EVENT_RECIPIENTS + 1}, (_, index) => ({id: `u${index}`})));
        client.announcement.mockImplementation(async ({recipientIds}) => ({created: recipientIds.length}));
        await expect(broadcastSystem("Новини", "Текст")).resolves.toEqual({count: MAX_EVENT_RECIPIENTS + 1});
        expect(client.announcement).toHaveBeenCalledTimes(2);
    });
});
