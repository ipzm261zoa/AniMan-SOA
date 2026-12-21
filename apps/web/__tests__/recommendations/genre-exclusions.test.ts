import {describe, expect, it} from "vitest";
import {
    filterExcludedGenres,
    getLearnedNegativeGenreIds,
    getLearnedNegativePenalty,
    hasExcludedGenre,
    isExclusionThinResult,
    normalizeExclusionGenreIds,
} from "@/features/recommendations/data/recommendationExclusions";

describe("normalizeExclusionGenreIds", () => {
    it("лишає лише додатні цілі без повторів", () => {
        expect(normalizeExclusionGenreIds([1, "2", 2, -1, 0, "x", 3.5])).toEqual([1, 2]);
    });
});

describe("hasExcludedGenre та filterExcludedGenres", () => {
    const candidates = [
        {genres: [{genreId: 1}, {genreId: 2}]},
        {genres: [{genreId: 3}]},
    ];

    it("визначає наявність заблокованого жанру", () => {
        expect(hasExcludedGenre(candidates[0], new Set([2]))).toBe(true);
        expect(hasExcludedGenre(candidates[1], new Set([2]))).toBe(false);
        expect(hasExcludedGenre(candidates[0], new Set())).toBe(false);
    });

    it("прибирає тайтли із заблокованими жанрами", () => {
        expect(filterExcludedGenres(candidates, new Set([2]))).toHaveLength(1);
        expect(filterExcludedGenres(candidates, new Set())).toHaveLength(2);
    });
});

describe("getLearnedNegativeGenreIds", () => {
    it("збирає жанри з вагою нижче порогу", () => {
        const weights = {
            genreWeights: new Map([[1, -0.6], [2, 0.5], [3, -0.5]]),
        } as Parameters<typeof getLearnedNegativeGenreIds>[0];
        const negative = getLearnedNegativeGenreIds(weights);

        expect(negative.has(1)).toBe(true);
        expect(negative.has(3)).toBe(true);
        expect(negative.has(2)).toBe(false);
    });
});

describe("getLearnedNegativePenalty", () => {
    it("знижує бал за кожен нецікавий жанр", () => {
        const candidate = {genres: [{genreId: 1}, {genreId: 2}, {genreId: 1}]};

        expect(getLearnedNegativePenalty(candidate, new Set([1]))).toBeCloseTo(0.8);
        expect(getLearnedNegativePenalty(candidate, new Set())).toBe(0);
    });
});

describe("isExclusionThinResult", () => {
    it("сигналізує про надто малу видачу після фільтрації", () => {
        expect(isExclusionThinResult(2, 1)).toBe(true);
        expect(isExclusionThinResult(0, 1)).toBe(false);
        expect(isExclusionThinResult(2, 5)).toBe(false);
    });
});
