import {describe, expect, test} from "vitest";
import type {RecommendationSettings} from "../../src/features/recommendations/data/recommendationTypes";
import {
    blendChannels,
    getFinalScore,
    getHybridScoreScale,
    normalizeChannelScore,
} from "../../src/features/recommendations/data/hybridScore";

function hybridSettings(contentWeight: number, collaborativeWeight: number): RecommendationSettings {
    return {
        method: "hybrid",
        contentWeight,
        collaborativeWeight,
        minScore: 0,
        sort: "score-desc",
        boostGenreIds: [],
        muteGenreIds: [],
        novelty: "neutral",
        popularityPref: "neutral",
    };
}

describe("hybrid score scale", () => {
    test("takes the maximum of each channel and ignores negative or non-finite scores", () => {
        const scale = getHybridScoreScale([
            {contentScore: 30, collaborativeScore: 0.5},
            {contentScore: 90, collaborativeScore: 0},
            {contentScore: Number.NaN, collaborativeScore: 1.8},
            {contentScore: -5, collaborativeScore: -2},
        ]);

        expect(scale.maxContentScore).toBe(90);
        expect(scale.maxCollaborativeScore).toBeCloseTo(1.8);
    });

    test("falls back to zero maxima for an empty candidate set", () => {
        expect(getHybridScoreScale([])).toEqual({maxContentScore: 0, maxCollaborativeScore: 0});
    });
});

describe("hybrid channel normalization", () => {
    test("maps a channel score to [0, 1] relative to its maximum", () => {
        expect(normalizeChannelScore(50, 100)).toBeCloseTo(0.5);
        expect(normalizeChannelScore(100, 100)).toBeCloseTo(1);
    });

    test("returns zero when the score or maximum is not usable", () => {
        expect(normalizeChannelScore(0, 100)).toBe(0);
        expect(normalizeChannelScore(50, 0)).toBe(0);
        expect(normalizeChannelScore(Number.NaN, 100)).toBe(0);
    });
});

describe("hybrid final score", () => {
    const scale = {maxContentScore: 100, maxCollaborativeScore: 2};

    test("uses only the selected channel for non-hybrid methods", () => {
        expect(getFinalScore(80, 1.5, {...hybridSettings(65, 35), method: "content"}, scale)).toBe(80);
        expect(getFinalScore(80, 1.5, {...hybridSettings(65, 35), method: "collaborative"}, scale)).toBe(1.5);
    });

    test("normalizes both channels before applying the hybrid weights", () => {
        // A candidate at the top of both channels scores 1 regardless of the weight split.
        expect(getFinalScore(100, 2, hybridSettings(65, 35), scale)).toBeCloseTo(1);
        // Half of the content maximum, no collaborative signal, fully content-weighted.
        expect(getFinalScore(50, 0, hybridSettings(100, 0), scale)).toBeCloseTo(0.5);
    });

    test("lets a strong collaborative match outrank a strong content match when both have collaborative signal", () => {
        const candidateScale = getHybridScoreScale([
            {contentScore: 100, collaborativeScore: 0.2},
            {contentScore: 10, collaborativeScore: 2},
        ]);
        const collaborativeHeavy = hybridSettings(10, 90);

        // Обидва мають колаборативний сигнал, тож ваговий розподіл застосовується.
        const strongContent = getFinalScore(100, 0.2, collaborativeHeavy, candidateScale);
        const strongCollaborative = getFinalScore(10, 2, collaborativeHeavy, candidateScale);

        expect(strongCollaborative).toBeGreaterThan(strongContent);
    });

    test("an item with no collaborative signal is ranked by content alone, not diluted by the content weight", () => {
        // Сильний контент без колаборативного сигналу не повинен тонути лише через малу content-вагу.
        expect(getFinalScore(80, 0, hybridSettings(35, 65), {maxContentScore: 100, maxCollaborativeScore: 2})).toBeCloseTo(0.8);
    });
});

describe("blendChannels (per-item collaborative fallback)", () => {
    test("with no collaborative signal, ranks by content alone (ignores the weight split)", () => {
        expect(blendChannels(0.8, 0, 35, 65)).toBeCloseTo(0.8);
    });

    test("with both channels present, applies the weighted average", () => {
        expect(blendChannels(1, 1, 35, 65)).toBeCloseTo(1);
        expect(blendChannels(0.5, 1, 35, 65)).toBeCloseTo((0.5 * 35 + 1 * 65) / 100);
    });

    test("a content-strong item without collaborative is not buried below a weak item that merely has collaborative", () => {
        const contentStrongNoCollab = blendChannels(0.8, 0, 35, 65);
        const weakWithCollab = blendChannels(0.1, 0.3, 35, 65);

        expect(contentStrongNoCollab).toBeGreaterThan(weakWithCollab);
    });

    test("with the fallback disabled (manga), a missing collaborative signal stays diluted by the weighted blend", () => {
        // Манга-режим: content без collaborative НЕ «вистрілює», а лишається × content-вагою,
        // тож не витісняє манги, знайдені через collaborative.
        expect(blendChannels(0.8, 0, 35, 65, false)).toBeCloseTo((0.8 * 35) / 100);
    });
});
