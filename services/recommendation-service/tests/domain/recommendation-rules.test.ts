import {isRecommendationFeedbackAction} from "@animan/contracts";
import {describe, expect, test} from "vitest";
import {
    addCollaborativeScore,
    createCollaborativeScoreAccumulator,
    finalizeCollaborativeScores,
    getOverlapConfidence,
    getPositiveMediaVector,
    getWeightedSimilarityDetails,
} from "../../src/domain/collaborativeSimilarity";
import {getRecommendationFeedbackWeight, shouldExcludeRecommendationFeedback} from "../../src/domain/feedback";
import {getQualityScore} from "../../src/domain/qualityScore";
import {getMissingPrerequisiteExclusions} from "../../src/domain/userPreferenceProfile";

describe("recommendation feedback rules", () => {
    test("accepts only active feedback actions used by the UI", () => {
        expect(isRecommendationFeedbackAction("INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("NOT_INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("HIDDEN")).toBe(true);
        expect(isRecommendationFeedbackAction("SEEN")).toBe(false);
    });

    test("uses positive, negative, and exclusion feedback with the expected meaning", () => {
        expect(getRecommendationFeedbackWeight("INTERESTED")).toBeGreaterThan(0);
        expect(getRecommendationFeedbackWeight("NOT_INTERESTED")).toBeLessThan(0);
        expect(shouldExcludeRecommendationFeedback("HIDDEN")).toBe(true);
        expect(shouldExcludeRecommendationFeedback("SEEN" as Parameters<typeof shouldExcludeRecommendationFeedback>[0])).toBe(false);
    });
});

describe("recommendation quality score", () => {
    test("does not reward titles without ratings", () => {
        expect(getQualityScore({averageRating: null, ratingCount: 100})).toBe(0);
        expect(getQualityScore({averageRating: 10, ratingCount: 0})).toBe(0);
    });

    test("rewards both stronger ratings and stronger confidence", () => {
        expect(getQualityScore({averageRating: 9, ratingCount: 20}))
            .toBeGreaterThan(getQualityScore({averageRating: 9, ratingCount: 1}));
        expect(getQualityScore({averageRating: 9, ratingCount: 10}))
            .toBeGreaterThan(getQualityScore({averageRating: 6, ratingCount: 10}));
    });
});

describe("collaborative weighted cosine similarity", () => {
    test("filters the user vector down to positive media signals", () => {
        const vector = getPositiveMediaVector(new Map([
            ["anime:1", 2],
            ["anime:2", 0],
            ["manga:1", -1],
        ]));

        expect([...vector.entries()]).toEqual([["anime:1", 2]]);
    });

    test("dampens weak overlap confidence", () => {
        expect(getOverlapConfidence(0)).toBe(0);
        expect(getOverlapConfidence(1)).toBeCloseTo(1 / 3);
        expect(getOverlapConfidence(4)).toBeCloseTo(4 / 6);
    });

    test("normalizes similarity instead of rewarding large lists by raw overlap", () => {
        const currentUser = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
        ]);
        const compactSimilarUser = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
        ]);
        const broadUserWithSameOverlap = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
            ["anime:3", 10],
            ["anime:4", 10],
        ]);

        const compact = getWeightedSimilarityDetails(currentUser, compactSimilarUser);
        const broad = getWeightedSimilarityDetails(currentUser, broadUserWithSameOverlap);

        expect(compact.cosine).toBeCloseTo(1);
        expect(compact.confidence).toBeCloseTo(0.5);
        expect(compact.similarity).toBeCloseTo(0.5);
        expect(broad.dotProduct).toBe(compact.dotProduct);
        expect(broad.similarity).toBeLessThan(compact.similarity);
    });

    test("normalizes collaborative item score by the sum of neighbor similarities", () => {
        const accumulator = createCollaborativeScoreAccumulator();

        addCollaborativeScore(accumulator, "anime:10", 0.25, 2);
        addCollaborativeScore(accumulator, "anime:10", 0.75, 1);

        const scores = finalizeCollaborativeScores(accumulator);

        expect(scores.get("anime:10")).toBeCloseTo(1.25);
    });
});

describe("franchise prerequisite rules", () => {
    test("excludes sequels and prequels when the user does not know the prerequisite", () => {
        const exclusions = getMissingPrerequisiteExclusions(
            [
                {fromAnimeId: 1, fromMangaId: null, toAnimeId: 2, toMangaId: null, relationType: "SEQUEL"},
                {fromAnimeId: null, fromMangaId: 3, toAnimeId: null, toMangaId: 4, relationType: "SEQUEL"},
                {fromAnimeId: 5, fromMangaId: null, toAnimeId: 6, toMangaId: null, relationType: "PREQUEL"},
            ],
            [1],
            [],
        );

        expect([...exclusions.animeIds].sort((left, right) => left - right)).toEqual([5]);
        expect(exclusions.mangaIds).toEqual([4]);
        expect(exclusions.count).toBe(2);
    });
});
