import {describe, expect, test} from "vitest";
import {
    ADAPTIVE_BLEND_CONFIG,
    getAdaptiveBlend,
    getAdaptiveContentShare,
} from "../../src/features/recommendations/data/hybridBlend";
import {
    buildColdStartWeights,
    COLD_START_CONFIG,
    hasColdStartSeeds,
} from "../../src/features/recommendations/data/coldStart";

describe("adaptive hybrid blend", () => {
    test("sparse data leans content; dense data leans collaborative", () => {
        const sparse = getAdaptiveBlend(0);
        const dense = getAdaptiveBlend(500);

        expect(sparse.contentWeight).toBeGreaterThan(sparse.collaborativeWeight);
        expect(dense.collaborativeWeight).toBeGreaterThan(dense.contentWeight);
    });

    test("content share decreases monotonically with interaction count", () => {
        const shares = [0, 5, 10, 25, 50, 100, 500].map((count) => getAdaptiveContentShare(count));

        for (let index = 1; index < shares.length; index += 1) {
            expect(shares[index]).toBeLessThanOrEqual(shares[index - 1]);
        }
    });

    test("content share stays within the configured clamp", () => {
        expect(getAdaptiveContentShare(0)).toBe(ADAPTIVE_BLEND_CONFIG.maxContentShare);
        expect(getAdaptiveContentShare(1_000_000)).toBe(ADAPTIVE_BLEND_CONFIG.minContentShare);

        for (const n of [0, 1, 7, 13, 40, 200]) {
            const share = getAdaptiveContentShare(n);

            expect(share).toBeGreaterThanOrEqual(ADAPTIVE_BLEND_CONFIG.minContentShare);
            expect(share).toBeLessThanOrEqual(ADAPTIVE_BLEND_CONFIG.maxContentShare);
        }
    });

    test("at the half-life point the raw content share is 0.5", () => {
        expect(getAdaptiveContentShare(ADAPTIVE_BLEND_CONFIG.halfLife)).toBeCloseTo(0.5);
    });

    test("weights sum to 1 and are deterministic for a fixed input", () => {
        const first = getAdaptiveBlend(12);
        const second = getAdaptiveBlend(12);

        expect(first.contentWeight + first.collaborativeWeight).toBeCloseTo(1);
        expect(first).toEqual(second);
    });

    test("uses a more content-heavy adaptive blend for anime than manga", () => {
        const animeBlend = getAdaptiveBlend(20, "anime");
        const mangaBlend = getAdaptiveBlend(20, "manga");

        expect(animeBlend.contentWeight).toBeGreaterThan(mangaBlend.contentWeight);
        expect(mangaBlend.collaborativeWeight).toBeGreaterThan(animeBlend.collaborativeWeight);
        expect(animeBlend.contentWeight + animeBlend.collaborativeWeight).toBeCloseTo(1);
        expect(mangaBlend.contentWeight + mangaBlend.collaborativeWeight).toBeCloseTo(1);
    });

    test("keeps a higher dense-profile content floor for anime than manga", () => {
        expect(getAdaptiveContentShare(1_000_000, "anime")).toBeGreaterThan(getAdaptiveContentShare(1_000_000, "manga"));
    });
});

describe("cold-start seeding", () => {
    test("detects whether seeds are present", () => {
        expect(hasColdStartSeeds(undefined)).toBe(false);
        expect(hasColdStartSeeds({})).toBe(false);
        expect(hasColdStartSeeds({genreIds: []})).toBe(false);
        expect(hasColdStartSeeds({genreIds: [1]})).toBe(true);
    });

    test("builds positive genre affinity for the selected genres only", () => {
        const weights = buildColdStartWeights({genreIds: [1, 2, 3]});

        expect(weights.genreWeights.get(1)).toBe(COLD_START_CONFIG.genreSeedWeight);
        expect(weights.genreWeights.get(2)).toBe(COLD_START_CONFIG.genreSeedWeight);
        expect(weights.genreWeights.get(3)).toBe(COLD_START_CONFIG.genreSeedWeight);
        expect(weights.genreWeights.get(99)).toBeUndefined();
    });
});
