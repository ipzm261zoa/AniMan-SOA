import {describe, expect, test} from "vitest";
import {getReleaseYearScore} from "../../src/features/recommendations/data/recommendationWeights";
import {
    getGenrePreferenceAdjustment,
    getNoveltyAdjustment,
    getPopularityPreferenceAdjustment,
    getPreferenceAdjustment,
} from "../../src/features/recommendations/data/recommendationPreferences";
import type {RecommendationSettings} from "../../src/features/recommendations/data/recommendationTypes";

function settings(overrides: Partial<RecommendationSettings>): RecommendationSettings {
    return {
        method: "hybrid",
        contentWeight: 65,
        collaborativeWeight: 35,
        minScore: 0,
        sort: "score-desc",
        boostGenreIds: [],
        muteGenreIds: [],
        novelty: "neutral",
        popularityPref: "neutral",
        ...overrides,
    };
}

const genres = [
    {genreId: 1, genre: {name: "Екшн"}},
    {genreId: 2, genre: {name: "Романтика"}},
];

describe("release year score", () => {
    test("rewards newer titles and ignores missing dates", () => {
        const thisYear = new Date().getFullYear();
        expect(getReleaseYearScore(new Date(`${thisYear}-01-01`))).toBe(1);
        expect(getReleaseYearScore(new Date(`${thisYear - 2}-01-01`))).toBe(1);
        expect(getReleaseYearScore(new Date(`${thisYear - 3}-01-01`))).toBe(0.6);
        expect(getReleaseYearScore(new Date(`${thisYear - 4}-01-01`))).toBe(0.6);
        expect(getReleaseYearScore(new Date(`${thisYear - 20}-01-01`))).toBe(0);
        expect(getReleaseYearScore(null)).toBe(0);
    });
});

describe("genre preference adjustment", () => {
    test("boosts matched boost genres and mutes matched mute genres", () => {
        const boosted = getGenrePreferenceAdjustment(genres, [1], []);
        expect(boosted.delta).toBeGreaterThan(0);
        expect(boosted.boosted).toEqual(["Екшн"]);

        const muted = getGenrePreferenceAdjustment(genres, [], [2]);
        expect(muted.delta).toBeLessThan(0);
        expect(muted.muted).toEqual(["Романтика"]);

        const none = getGenrePreferenceAdjustment(genres, [99], [98]);
        expect(none.delta).toBe(0);
    });
});

describe("novelty adjustment", () => {
    test("prefer rewards new, avoid rewards old, neutral does nothing", () => {
        expect(getNoveltyAdjustment(1, "prefer")).toBeGreaterThan(0);
        expect(getNoveltyAdjustment(0, "prefer")).toBe(0);
        expect(getNoveltyAdjustment(0, "avoid")).toBeGreaterThan(0);
        expect(getNoveltyAdjustment(1, "avoid")).toBe(0);
        expect(getNoveltyAdjustment(1, "neutral")).toBe(0);
    });
});

describe("popularity preference adjustment", () => {
    test("prefer rewards popular, avoid rewards niche, neutral does nothing", () => {
        expect(getPopularityPreferenceAdjustment(1, "prefer")).toBeGreaterThan(0);
        expect(getPopularityPreferenceAdjustment(0, "prefer")).toBe(0);
        expect(getPopularityPreferenceAdjustment(0, "avoid")).toBeGreaterThan(0);
        expect(getPopularityPreferenceAdjustment(1, "avoid")).toBe(0);
        expect(getPopularityPreferenceAdjustment(0.5, "neutral")).toBe(0);
    });
});

describe("combined preference adjustment", () => {
    test("sums channels and reports reasons for active preferences", () => {
        const result = getPreferenceAdjustment(
            {dateRelease: new Date(`${new Date().getFullYear()}-01-01`), genres},
            settings({boostGenreIds: [1], novelty: "prefer", popularityPref: "avoid"}),
            0.2,
        );

        expect(result.delta).toBeGreaterThan(0);
        expect(result.reasons).toContain("обрані жанри: Екшн");
        expect(result.reasons).toContain("радше нові тайтли");
        expect(result.reasons).toContain("радше нішеве");
    });

    test("returns zero delta and no reasons when everything is neutral", () => {
        const result = getPreferenceAdjustment({dateRelease: null, genres}, settings({}), 0.5);
        expect(result.delta).toBe(0);
        expect(result.reasons).toEqual([]);
    });
});
