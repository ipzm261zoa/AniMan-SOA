import {describe, expect, it} from "vitest";
import {
    addCollaborativeScore,
    createCollaborativeScoreAccumulator,
    finalizeCollaborativeScores,
    getOverlapConfidence,
    getPositiveMediaVector,
    getVectorNorm,
    getWeightedSimilarityDetails,
} from "@/features/recommendations/data/collaborativeSimilarity";

describe("getVectorNorm", () => {
    it("обчислює евклідову норму", () => {
        expect(getVectorNorm(new Map([["a", 3], ["b", 4]]))).toBe(5);
    });

    it("ігнорує нульові та від'ємні ваги", () => {
        expect(getVectorNorm(new Map([["a", 3], ["b", -4], ["c", 0]]))).toBe(3);
    });

    it("повертає 0 для порожнього вектора", () => {
        expect(getVectorNorm(new Map())).toBe(0);
    });
});

describe("getPositiveMediaVector", () => {
    it("лишає лише додатні ваги", () => {
        const vector = getPositiveMediaVector(new Map([["a", 2], ["b", -1], ["c", 0]]));

        expect(vector.size).toBe(1);
        expect(vector.get("a")).toBe(2);
        expect(vector.has("b")).toBe(false);
    });
});

describe("getOverlapConfidence", () => {
    it("зростає з кількістю спільних творів", () => {
        expect(getOverlapConfidence(0)).toBe(0);
        expect(getOverlapConfidence(2)).toBe(0.5);
        expect(getOverlapConfidence(6)).toBeCloseTo(0.75);
    });

    it("з нульовим демпфуванням дає повну довіру", () => {
        expect(getOverlapConfidence(2, 0)).toBe(1);
    });
});

describe("getWeightedSimilarityDetails", () => {
    it("ідентичні вектори дають косинус 1", () => {
        const details = getWeightedSimilarityDetails(
            new Map([["anime:1", 1], ["anime:2", 1]]),
            new Map([["anime:1", 1], ["anime:2", 1]]),
        );

        expect(details.cosine).toBeCloseTo(1);
        expect(details.commonCount).toBe(2);
        // similarity = cosine * confidence = 1 * (2 / (2 + 2)) = 0.5
        expect(details.similarity).toBeCloseTo(0.5);
    });

    it("ортогональні вектори дають нульову схожість", () => {
        const details = getWeightedSimilarityDetails(
            new Map([["anime:1", 1]]),
            new Map([["anime:2", 1]]),
        );

        expect(details.cosine).toBe(0);
        expect(details.similarity).toBe(0);
    });
});

describe("акумулятор колаборативних балів", () => {
    it("повертає зважене за схожістю середнє оцінок", () => {
        const accumulator = createCollaborativeScoreAccumulator();
        addCollaborativeScore(accumulator, "anime:1", 0.5, 8);
        addCollaborativeScore(accumulator, "anime:1", 0.3, 6);

        const scores = finalizeCollaborativeScores(accumulator);

        // (0.5*8 + 0.3*6) / (0.5 + 0.3) = 5.8 / 0.8 = 7.25
        expect(scores.get("anime:1")).toBeCloseTo(7.25);
    });

    it("ігнорує недійсні вхідні значення", () => {
        const accumulator = createCollaborativeScoreAccumulator();
        addCollaborativeScore(accumulator, "anime:2", 0, 5);
        addCollaborativeScore(accumulator, "anime:2", -1, 5);

        expect(finalizeCollaborativeScores(accumulator).has("anime:2")).toBe(false);
    });
});
