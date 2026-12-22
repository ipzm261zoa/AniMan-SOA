import {type CandidateCriteria, DEFAULT_RECOMMENDATION_SETTINGS, SERVICE_TOKEN_HEADER} from "@animan/contracts";
import {beforeEach, describe, expect, it} from "vitest";
import {buildApp} from "../src/app";
import {anime, createMemorySources, manga} from "./memorySources";

const TOKEN = "test-token";
const criteria: CandidateCriteria = {
    query: null, statuses: [], kinds: [], ratings: [], genreIds: [], genreMode: "all", excludeGenreIds: [],
    studioIds: [], publisherIds: [], peopleIds: [], years: [], episodes: [], durations: [],
};
let sources = createMemorySources();
let app = buildApp({sources, serviceToken: TOKEN});

beforeEach(() => {
    sources = createMemorySources([anime(1, [1]), anime(2, [2]), manga(3, [1])]);
    app = buildApp({sources, serviceToken: TOKEN});
});

async function call(method: "GET" | "POST" | "PUT" | "DELETE", url: string, payload?: object) {
    const response = await app.inject({method, url, payload, headers: {[SERVICE_TOKEN_HEADER]: TOKEN}});

    return {status: response.statusCode, body: response.body ? response.json() : null};
}

const recommend = (body: object = {}) => call("POST", "/v1/users/u1/recommendations", body);

describe("доступ", () => {
    it("без токена доступна лише перевірка стану", async () => {
        expect((await app.inject({method: "GET", url: "/health"})).json()).toEqual({status: "ok", service: "recommendation-service"});
        expect((await app.inject({method: "POST", url: "/v1/users/u1/recommendations", payload: {}})).statusCode).toBe(401);
    });
});

describe("рекомендації", () => {
    it("без даних про користувача повертає порожню видачу", async () => {
        const {status, body} = await recommend();

        expect(status).toBe(200);
        expect(body).toMatchObject({anime: [], manga: [], stats: {hasEnoughData: false}});
    });

    it("повертає посилання і бали без даних картки", async () => {
        const {body} = await recommend({coldStartGenreIds: [1], includeRails: true});

        expect(body.anime[0]).toMatchObject({type: "anime", id: 1, scorePercent: 100});
        expect(Object.keys(body.anime[0]).sort()).toEqual([
            "collaborativeScore", "collaborativeScorePercent", "contentScore", "contentScorePercent",
            "feedbackAction", "id", "reasons", "score", "scorePercent", "type",
        ]);
        expect(body.rails.tasteGenres).toEqual([{genreId: 1, weight: 1}]);
    });

    it("передає умови відбору сховищу", async () => {
        const filter = {...criteria, query: {text: "Наруто", normalized: "наруто"}, years: [{min: 2010, max: 2017}, {max: 1979}]};
        await recommend({anime: filter, settings: DEFAULT_RECOMMENDATION_SETTINGS, coldStartGenreIds: [1]});

        expect(sources.core.animeCandidates).toHaveBeenCalledWith([], filter);
        expect(sources.core.mangaCandidates).toHaveBeenCalledWith([], undefined);
    });

    it.each([
        {anime: {...criteria, genreIds: ["abc"]}},
        {anime: {statuses: []}},
        {settings: {...DEFAULT_RECOMMENDATION_SETTINGS, method: "random"}},
        {settings: {...DEFAULT_RECOMMENDATION_SETTINGS, minScore: 101}},
        {coldStartGenreIds: [0]},
    ])("відхиляє некоректний запит %#", async (body) => {
        expect((await recommend(body)).status).toBe(400);
    });
});

describe("виключені жанри", () => {
    it("замінює список і прибирає повтори", async () => {
        expect((await call("PUT", "/v1/users/u1/excluded-genres", {genreIds: [5, 3, 5]})).body).toEqual({genreIds: [5, 3]});
        expect((await call("GET", "/v1/users/u1/excluded-genres")).body).toEqual({genreIds: [5, 3]});
        expect((await call("GET", "/v1/users/u2/excluded-genres")).body).toEqual({genreIds: []});

        await call("PUT", "/v1/users/u1/excluded-genres", {genreIds: []});
        expect((await call("GET", "/v1/users/u1/excluded-genres")).body).toEqual({genreIds: []});
    });
});

describe("відгук на рекомендацію", () => {
    it("приховує твір, а скасування повертає його", async () => {
        const ids = async () => (await recommend({coldStartGenreIds: [1, 2]})).body.anime.map((item: {id: number}) => item.id);

        expect((await call("PUT", "/v1/users/u1/feedback/anime/1", {action: "HIDDEN"})).status).toBe(204);
        expect(await ids()).toEqual([2]);

        expect((await call("DELETE", "/v1/users/u1/feedback/anime/1")).status).toBe(204);
        expect((await ids()).toSorted()).toEqual([1, 2]);
    });

    it("відхиляє невідому дію і тип", async () => {
        expect((await call("PUT", "/v1/users/u1/feedback/anime/1", {action: "SEEN"})).status).toBe(400);
        expect((await call("PUT", "/v1/users/u1/feedback/people/1", {action: "HIDDEN"})).status).toBe(400);
    });
});
