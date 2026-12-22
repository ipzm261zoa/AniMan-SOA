import {DEFAULT_RECOMMENDATION_SETTINGS} from "@animan/contracts";
import {describe, expect, it} from "vitest";
import {recommend} from "../src/engine/recommend";
import type {ListEntry, OtherUserEntry} from "../src/storage/coreReader";
import {anime, createMemorySources, manga} from "./memorySources";

const inList = (media: ListEntry["media"], status: string, score: number | null = null): ListEntry =>
    ({media, status, score, progress: media.type === "anime" ? {episodes: 12} : {chapters: 20, volumes: 3}});
const ids = (items: {id: number}[]) => items.map((item) => item.id);
const relation = (from: number, to: number, relationType: string) =>
    ({fromAnimeId: from, fromMangaId: null, toAnimeId: to, toMangaId: null, relationType});

describe("recommend", () => {
    it("підносить твори з улюбленими жанрами і пояснює чому", async () => {
        const catalog = [anime(1, [1]), anime(2, [1]), anime(3, [2])];
        const sources = createMemorySources(catalog, {userLists: async () => [inList(catalog[0], "Переглянуто", 10)]});
        const result = await recommend(sources, "u1");

        expect(result.anime[0]).toMatchObject({id: 2, scorePercent: 100});
        expect(result.anime[0].reasons).toContain("збіг за жанрами: Жанр 1");
        expect(result.stats).toMatchObject({animeListCount: 1, ratedCount: 1, hasEnoughData: true});
    });

    it("не радить переглянуте, але лишає заплановане", async () => {
        const catalog = [anime(1, [1]), anime(2, [1])];
        const sources = createMemorySources(catalog, {
            userLists: async () => [inList(catalog[0], "Переглянуто"), inList(catalog[1], "Заплановано")],
        });

        expect(ids((await recommend(sources, "u1")).anime)).toEqual([2]);
    });

    it("прибирає франшизу кинутого твору і продовження невідомого", async () => {
        const catalog = [anime(1, [1]), anime(2, [1]), anime(3, [1]), anime(4, [1]), anime(5, [1])];
        const sources = createMemorySources(catalog, {
            userLists: async () => [inList(catalog[0], "Кинуто")],
            favorites: async () => ({media: [{type: "anime", id: 5}], peopleIds: []}),
            relations: async () => [relation(1, 2, "SIDE_STORY"), relation(3, 4, "SEQUEL")],
        });
        const result = await recommend(sources, "u1");

        expect(ids(result.anime).toSorted()).toEqual([3, 5]);
        expect(result.stats).toMatchObject({droppedCount: 1, droppedRelatedExclusionCount: 1, franchisePrerequisiteExclusionCount: 1});
    });

    it("знаходить твори зі списків схожих користувачів", async () => {
        const catalog = [anime(1, [1]), anime(2, [9]), anime(3, [8])];
        const other = (id: number): OtherUserEntry => ({type: "anime", id, userId: "u2", status: "Переглянуто", score: 10});
        const sources = createMemorySources(catalog, {
            userLists: async () => [inList(catalog[0], "Переглянуто", 10)],
            listEntriesFor: async () => [other(1)],
            listEntriesOf: async () => [other(1), other(2)],
        });
        const result = await recommend(sources, "u1", {settings: {...DEFAULT_RECOMMENDATION_SETTINGS, method: "collaborative"}});

        expect(ids(result.anime)).toEqual([2]);
        expect(result.stats.similarUserCount).toBe(1);
    });

    it("враховує виключені жанри", async () => {
        const sources = createMemorySources([anime(1, [1, 2]), manga(2, [1]), manga(3, [4])]);
        await sources.preferences.setExcludedGenreIds("u1", [2]);
        const result = await recommend(sources, "u1", {coldStartGenreIds: [1]});

        expect([ids(result.anime), ids(result.manga)]).toEqual([[], [2]]);
        expect(result.stats).toMatchObject({excludedGenreCount: 1, exclusionThinResult: true});
    });

    it("hidden вилучає твір з профілю, а не з видачі", async () => {
        const catalog = [anime(1, [1]), anime(2, [2])];
        const sources = createMemorySources(catalog, {
            userLists: async () => catalog.map((item) => inList(item, "Переглянуто", 9)),
        });

        expect(ids((await recommend(sources, "u1", {hidden: [{type: "anime", id: 1}]})).anime)).toEqual([1]);
    });
});
