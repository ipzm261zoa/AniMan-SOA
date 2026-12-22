import {describe, expect, it} from "vitest";
import {getRecommendationFeedbackWeight, shouldExcludeRecommendationFeedback} from "../../src/domain/feedback";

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
