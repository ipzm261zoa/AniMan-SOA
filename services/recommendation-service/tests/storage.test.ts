import type {CandidateCriteria} from "@animan/contracts";
import {describe, expect, it} from "vitest";
import {animeCandidateWhere, mangaCandidateWhere} from "../src/storage/candidateFilter";
import {mergeRatings} from "../src/storage/coreReader";
import {assertAllowed, createDatabase} from "../src/storage/database";

describe("межа володіння даними", () => {
    it("дозволяє читати ядро і змінювати власні таблиці", () => {
        expect(() => assertAllowed("Anime", "findMany")).not.toThrow();
        expect(() => assertAllowed("RecommendationFeedback", "upsert")).not.toThrow();
    });

    it("клієнт бази відхиляє запис у таблиці ядра ще до запиту", async () => {
        const db = createDatabase("postgresql://localhost:1/none");

        await expect(db.userAnimeList.deleteMany()).rejects.toThrow("володіє ядро");
        await expect(db.anime.update({where: {id: 1}, data: {titleUa: "x"}})).rejects.toThrow("володіє ядро");
        await db.$disconnect();
    });
});

describe("mergeRatings", () => {
    it("зважує середні за кількістю оцінок", () => {
        const ratings = mergeRatings([
            {id: 1, average: 8, count: 3},
            {id: 1, average: 4, count: 1},
            {id: 2, average: null, count: 0},
            {id: null, average: 5, count: 1},
        ]);

        expect([...ratings]).toEqual([[1, {averageRating: 7, ratingCount: 4}]]);
    });
});

describe("умови відбору", () => {
    const criteria: CandidateCriteria = {
        query: null, statuses: [], kinds: [], ratings: ["PG"], genreIds: [1, 2], genreMode: "all", excludeGenreIds: [3],
        studioIds: [4], publisherIds: [5], peopleIds: [], years: [{max: 1979}], episodes: [{min: 31}], durations: [],
    };

    it("без умов лише виключає відомі твори", () => {
        expect(animeCandidateWhere([])).toEqual({AND: []});
        expect(mangaCandidateWhere([7])).toEqual({AND: [{id: {notIn: [7]}}]});
    });

    it("враховує поля, властиві типу твору", () => {
        const shared = [
            {id: {notIn: [7]}},
            {genres: {some: {genreId: 1}}},
            {genres: {some: {genreId: 2}}},
            {genres: {none: {genreId: {in: [3]}}}},
            {OR: [{dateRelease: {lte: new Date("1979-12-31T23:59:59Z")}}]},
        ];

        expect(animeCandidateWhere([7], criteria)).toEqual({
            AND: [...shared, {rating: {in: ["PG"]}}, {studioId: {in: [4]}}, {OR: [{episodes: {gte: 31}}]}],
        });
        expect(mangaCandidateWhere([7], criteria)).toEqual({AND: [...shared, {publisherId: {in: [5]}}]});
    });

    it("режим any об'єднує жанри", () => {
        expect(mangaCandidateWhere([], {...criteria, genreMode: "any", excludeGenreIds: [], years: [], publisherIds: []}))
            .toEqual({AND: [{genres: {some: {genreId: {in: [1, 2]}}}}]});
    });
});
