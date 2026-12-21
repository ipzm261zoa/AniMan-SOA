import {describe, expect, it} from "vitest";
import {
    getRecommendationFeedbackWeight,
    isRecommendationFeedbackAction,
    shouldExcludeRecommendationFeedback,
    toRecommendationFeedbackTargetType,
} from "@/features/recommendations/helpers/recommendationFeedback";

describe("isRecommendationFeedbackAction", () => {
    it("розпізнає валідні дії", () => {
        expect(isRecommendationFeedbackAction("INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("NOT_INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("HIDDEN")).toBe(true);
    });

    it("відхиляє невалідні значення", () => {
        expect(isRecommendationFeedbackAction("SEEN")).toBe(false);
        expect(isRecommendationFeedbackAction(123)).toBe(false);
        expect(isRecommendationFeedbackAction(null)).toBe(false);
    });
});

describe("toRecommendationFeedbackTargetType", () => {
    it("мапить тип медіа", () => {
        expect(toRecommendationFeedbackTargetType("anime")).toBe("ANIME");
        expect(toRecommendationFeedbackTargetType("manga")).toBe("MANGA");
        expect(toRecommendationFeedbackTargetType("people")).toBeNull();
    });
});

describe("getRecommendationFeedbackWeight", () => {
    it("дає вагу за дією користувача", () => {
        expect(getRecommendationFeedbackWeight("INTERESTED")).toBeGreaterThan(0);
        expect(getRecommendationFeedbackWeight("NOT_INTERESTED")).toBeLessThan(0);
        expect(getRecommendationFeedbackWeight("HIDDEN")).toBe(0);
    });
});

describe("shouldExcludeRecommendationFeedback", () => {
    it("виключає з видачі лише приховані", () => {
        expect(shouldExcludeRecommendationFeedback("HIDDEN")).toBe(true);
        expect(shouldExcludeRecommendationFeedback("INTERESTED")).toBe(false);
    });
});
