import {beforeEach, describe, expect, it, vi} from "vitest";

const {prisma, client, getCurrentUser} = vi.hoisted(() => ({
    prisma: {
        anime: {findMany: vi.fn(), findUnique: vi.fn()},
        manga: {findMany: vi.fn(), findUnique: vi.fn()},
    },
    client: {
        recommend: vi.fn(), excludedGenres: vi.fn(), setExcludedGenres: vi.fn(), setFeedback: vi.fn(), removeFeedback: vi.fn(),
    },
    getCurrentUser: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({prisma}));
vi.mock("@/lib/auth", () => ({getCurrentUser}));
vi.mock("next/cache", () => ({revalidatePath: vi.fn()}));
vi.mock("@/lib/services/recommendationClient", () => ({recommendationClient: client}));

const {getUserRecommendations} = await import("@/features/recommendations/data/recommendations");
const {parseCatalogFilters, toCandidateCriteria} = await import("@/lib/helpers/catalog");
const {getHomeQuickRecommendations} = await import("@/lib/data/home");
const {ServiceError} = await import("@/lib/services/serviceClient");
const feedbackRoute = await import("@/app/api/recommendations/feedback/route");
const exclusionsRoute = await import("@/app/api/recommendations/exclusions/route");

const ranked = (type: "anime" | "manga", id: number, score = 1) => ({
    type, id, score, contentScore: score, collaborativeScore: 0, scorePercent: 100, contentScorePercent: 100,
    collaborativeScorePercent: 0, feedbackAction: null, reasons: ["причина"],
});
const stats = {hasEnoughData: true};
const request = (method: string, body: object) => new Request("http://core.test/api", {method, body: JSON.stringify(body)});

beforeEach(() => {
    vi.resetAllMocks();
    getCurrentUser.mockResolvedValue({id: "u1"});
    prisma.anime.findMany.mockResolvedValue([{id: 1, titleRomaji: "A"}]);
    prisma.manga.findMany.mockResolvedValue([{id: 1, titleRomaji: "M"}]);
});

describe("getUserRecommendations", () => {
    it("додає картки, зберігає порядок і пропускає видалені твори", async () => {
        prisma.anime.findMany.mockResolvedValue([{id: 1, titleRomaji: "A"}, {id: 2, titleRomaji: "B"}]);
        client.recommend.mockResolvedValue({
            anime: [ranked("anime", 2), ranked("anime", 404), ranked("anime", 1)],
            manga: [],
            stats,
            rails: {forYou: [ranked("anime", 1), ranked("manga", 1)], gems: [], season: [], crossMedia: [], tasteGenres: []},
        });
        const result = await getUserRecommendations("u1", {includeRails: true, coldStartGenreIds: [3]});

        expect(client.recommend).toHaveBeenCalledWith("u1", expect.objectContaining({includeRails: true, coldStartGenreIds: [3]}));
        expect(result.anime.map((entry) => entry.item.titleRomaji)).toEqual(["B", "A"]);
        expect(result.rails?.forYou.map((entry) => entry.item.titleRomaji)).toEqual(["A", "M"]);
        expect(prisma.anime.findMany.mock.calls[0][0].where).toEqual({id: {in: [2, 404, 1]}});
    });

    it("головна сторінка працює без сервісу, але не приховує інших помилок", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        client.recommend.mockRejectedValueOnce(new ServiceError("recommendation-service", "сервіс недоступний"));
        await expect(getHomeQuickRecommendations("u1")).resolves.toEqual([]);

        client.recommend.mockRejectedValueOnce(new Error("інша помилка"));
        await expect(getHomeQuickRecommendations("u1")).rejects.toThrow("інша помилка");
    });
});

describe("toCandidateCriteria", () => {
    it("перетворює коди фільтрів на числові межі", () => {
        const criteria = toCandidateCriteria(parseCatalogFilters({
            q: "Наруто!", year: ["1990s", "older", "невідомий"], episodes: "long", duration: "short", genreId: "5",
        }));

        expect(criteria).toMatchObject({
            query: {text: "Наруто!", normalized: "наруто"},
            years: [{min: 1990, max: 1999}, {max: 1979}],
            episodes: [{min: 31}],
            durations: [{min: 1, max: 10}],
            genreIds: [5],
        });
        expect(toCandidateCriteria(parseCatalogFilters({q: "!!"})).query).toBeNull();
    });
});

describe("api/recommendations/feedback", () => {
    it("зберігає відгук через сервіс", async () => {
        prisma.manga.findUnique.mockResolvedValue({id: 7});
        const response = await feedbackRoute.POST(request("POST", {type: "manga", mediaId: 7, action: "HIDDEN"}));

        expect(await response.json()).toEqual({success: true, feedback: {action: "HIDDEN"}});
        expect(client.setFeedback).toHaveBeenCalledWith("u1", {type: "manga", id: 7}, {action: "HIDDEN"});
    });

    it("перевіряє дані і наявність твору до звернення до сервісу", async () => {
        expect((await feedbackRoute.POST(request("POST", {type: "people", mediaId: 7, action: "HIDDEN"}))).status).toBe(400);
        expect((await feedbackRoute.POST(request("POST", {type: "anime", mediaId: 7, action: "SEEN"}))).status).toBe(400);

        prisma.anime.findUnique.mockResolvedValue(null);
        expect((await feedbackRoute.POST(request("POST", {type: "anime", mediaId: 7, action: "HIDDEN"}))).status).toBe(404);
        expect(client.setFeedback).not.toHaveBeenCalled();
    });

    it("скасовує відгук", async () => {
        const response = await feedbackRoute.DELETE(request("DELETE", {type: "anime", mediaId: 7}));

        expect(await response.json()).toEqual({success: true, feedback: null});
        expect(client.removeFeedback).toHaveBeenCalledWith("u1", {type: "anime", id: 7});
    });

    it("без входу відповідає 401", async () => {
        getCurrentUser.mockResolvedValue(null);
        expect((await feedbackRoute.DELETE(request("DELETE", {type: "anime", mediaId: 7}))).status).toBe(401);
    });
});

describe("api/recommendations/exclusions", () => {
    it("очищає список жанрів перед збереженням", async () => {
        client.setExcludedGenres.mockResolvedValue({genreIds: [3, 5]});
        const response = await exclusionsRoute.PUT(request("PUT", {genreIds: [3, "5", 3, -1, "x"]}));

        expect(client.setExcludedGenres).toHaveBeenCalledWith("u1", [3, 5]);
        expect(await response.json()).toEqual({success: true, genreIds: [3, 5]});
    });

    it("збій сервісу перетворює на 503", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {});
        client.excludedGenres.mockRejectedValue(new ServiceError("recommendation-service", "сервіс недоступний"));

        expect((await exclusionsRoute.GET()).status).toBe(503);
    });
});
