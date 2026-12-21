import {describe, expect, test} from "vitest";
import {
    EXCLUSION_CONFIG,
    filterExcludedGenres,
    getLearnedNegativeGenreIds,
    getLearnedNegativePenalty,
    hasExcludedGenre,
    isExclusionThinResult,
    normalizeExclusionGenreIds,
} from "../../src/features/recommendations/data/recommendationExclusions";
import {createRecommendationWeightMaps} from "../../src/features/recommendations/data/userPreferenceProfile";

const candidate = (genreIds: number[]) => ({genres: genreIds.map((genreId) => ({genreId}))});

describe("exclusion input normalization", () => {
    test("keeps positive integers, dedupes, drops invalid values", () => {
        const result = normalizeExclusionGenreIds([1, 2, 2, 3, -1, 0, "4", "x", 1.5, null]);

        expect(result.sort((left, right) => left - right)).toEqual([1, 2, 3, 4]);
    });
});

describe("hard genre exclusions", () => {
    test("removes candidates carrying an excluded genre and keeps the rest", () => {
        const candidates = [candidate([1, 9]), candidate([2]), candidate([3, 1])];
        const kept = filterExcludedGenres(candidates, new Set([1]));

        expect(kept).toHaveLength(1);
        expect(kept[0].genres.map((genreItem) => genreItem.genreId)).toEqual([2]);
    });

    test("an empty exclusion set keeps everything", () => {
        const candidates = [candidate([1]), candidate([2])];

        expect(filterExcludedGenres(candidates, new Set())).toHaveLength(2);
        expect(hasExcludedGenre(candidate([1]), new Set())).toBe(false);
    });
});

describe("learned negatives (soft, derived from profile weights)", () => {
    test("flags genres at or below the negative threshold only", () => {
        const weights = createRecommendationWeightMaps();
        weights.genreWeights.set(5, EXCLUSION_CONFIG.learnedNegativeThreshold - 0.3);
        weights.genreWeights.set(6, 0.5);

        const negative = getLearnedNegativeGenreIds(weights);

        expect(negative.has(5)).toBe(true);
        expect(negative.has(6)).toBe(false);
    });

    test("penalty scales with matched negative genres and never removes a candidate", () => {
        const negative = new Set([5]);

        expect(getLearnedNegativePenalty(candidate([5]), negative)).toBe(EXCLUSION_CONFIG.learnedNegativePenalty);
        expect(getLearnedNegativePenalty(candidate([6]), negative)).toBe(0);

        // soft: a learned-negative candidate that is NOT hard-excluded stays in the list (only downweighted)
        const kept = filterExcludedGenres([candidate([5])], new Set());

        expect(kept).toHaveLength(1);
        expect(getLearnedNegativePenalty(candidate([5]), negative)).toBeGreaterThan(0);
    });
});

describe("anti-empty path", () => {
    test("flags thin results only when exclusions are active", () => {
        expect(isExclusionThinResult(0, 0)).toBe(false);
        expect(isExclusionThinResult(2, 1)).toBe(true);
        expect(isExclusionThinResult(2, EXCLUSION_CONFIG.thinResultThreshold)).toBe(false);
    });
});
