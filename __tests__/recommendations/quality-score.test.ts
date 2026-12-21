import {describe, expect, it} from "vitest";
import {getQualityScore} from "@/features/recommendations/data/qualityScore";

describe("getQualityScore", () => {
    it("повертає 0 без рейтингу або без оцінок", () => {
        expect(getQualityScore({averageRating: null, ratingCount: 100})).toBe(0);
        expect(getQualityScore({averageRating: 10, ratingCount: 0})).toBe(0);
        expect(getQualityScore({averageRating: 5, ratingCount: 100})).toBe(0);
    });

    it("дає максимум за високий рейтинг і велику кількість оцінок", () => {
        expect(getQualityScore({averageRating: 10, ratingCount: 100})).toBeCloseTo(1);
    });

    it("зростає з кількістю оцінок (байєсівська довіра)", () => {
        const few = getQualityScore({averageRating: 8, ratingCount: 5});
        const many = getQualityScore({averageRating: 8, ratingCount: 50});

        expect(many).toBeGreaterThan(few);
    });
});
