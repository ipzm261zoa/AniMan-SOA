import {describe, expect, test} from "vitest";
import {
    getImplicitListWeight,
    getProgressRatio,
    IMPLICIT_SIGNAL_CONFIG,
    isRewatchListStatus,
} from "../../src/features/recommendations/data/implicitSignals";
import {getRatingWeight} from "../../src/features/recommendations/data/recommendationWeights";

const C = IMPLICIT_SIGNAL_CONFIG;

describe("rewatch status detection", () => {
    test("recognizes the anime rewatch status and not plain watching", () => {
        expect(isRewatchListStatus("Передивляюся")).toBe(true);
        expect(isRewatchListStatus("Дивлюся")).toBe(false);
        expect(isRewatchListStatus("Переглянуто")).toBe(false);
    });
});

describe("getProgressRatio", () => {
    test("returns watched/total clamped to [0,1]", () => {
        expect(getProgressRatio(2, 24)).toBeCloseTo(2 / 24);
        expect(getProgressRatio(30, 12)).toBe(1); // перепроходження за межі total
        expect(getProgressRatio(0, 24)).toBe(0);
    });

    test("returns null when total is unknown or non-positive", () => {
        expect(getProgressRatio(5, null)).toBeNull();
        expect(getProgressRatio(5, 0)).toBeNull();
        expect(getProgressRatio(null, 24)).toBe(0);
    });
});

describe("implicit list weight by status (no explicit score)", () => {
    test("each status maps to its configured implicit weight", () => {
        expect(getImplicitListWeight("Переглянуто", null)).toBe(C.completedNoScoreWeight); // completed
        expect(getImplicitListWeight("Прочитано", null)).toBe(C.completedNoScoreWeight);
        expect(getImplicitListWeight("Дивлюся", null)).toBe(C.activeWeight); // active
        expect(getImplicitListWeight("Читаю", null)).toBe(C.activeWeight);
        expect(getImplicitListWeight("Планую", null)).toBe(C.plannedIntentWeight); // intent
        expect(getImplicitListWeight("Відкладено", null)).toBe(C.onHoldWeight); // neutral
        expect(getImplicitListWeight("Передивляюся", null)).toBe(C.rewatchWeight); // rewatch
    });

    test("completed без оцінки слабший за завершене з високою оцінкою", () => {
        expect(getImplicitListWeight("Переглянуто", null))
            .toBeLessThan(getImplicitListWeight("Переглянуто", 9));
    });

    test("rewatch is the strongest positive signal", () => {
        expect(getImplicitListWeight("Передивляюся", null))
            .toBeGreaterThan(getImplicitListWeight("Переглянуто", 10));
    });
});

describe("explicit rating priority (no double counting)", () => {
    test("when a score is present, the implicit status weight is ignored", () => {
        // Має дорівнювати чистій вазі оцінки, а не сумі статус+оцінка.
        expect(getImplicitListWeight("Переглянуто", 8)).toBe(getRatingWeight(8));
        expect(getImplicitListWeight("Дивлюся", 10)).toBe(getRatingWeight(10));
        // Не подвійний рахунок: явно не дорівнює implicit-вазі статусу.
        expect(getImplicitListWeight("Переглянуто", 8)).not.toBe(C.completedNoScoreWeight);
    });

    test("a low explicit score yields a negative profile weight regardless of status", () => {
        expect(getImplicitListWeight("Дивлюся", 2)).toBeLessThan(0);
    });
});

describe("dropped: early vs late", () => {
    test("early drop (progress/total below threshold) is a strong negative", () => {
        expect(getImplicitListWeight("Кинуто", null, 0.1)).toBe(C.earlyDropWeight);
    });

    test("late drop is a weak negative", () => {
        expect(getImplicitListWeight("Кинуто", null, 0.8)).toBe(C.lateDropWeight);
        expect(getImplicitListWeight("Кинуто", null, null)).toBe(C.lateDropWeight); // невідомий прогрес -> слабкий
    });

    test("early drop понижує сильніше за пізній", () => {
        expect(getImplicitListWeight("Кинуто", null, 0.05))
            .toBeLessThan(getImplicitListWeight("Кинуто", null, 0.9));
    });
});

describe("rewatch with a positive score gets a bonus over the floor", () => {
    test("rewatch + high score exceeds rewatch alone", () => {
        expect(getImplicitListWeight("Передивляюся", 10))
            .toBe(C.rewatchWeight + Math.max(0, getRatingWeight(10)) * C.rewatchScoredBonus);
        expect(getImplicitListWeight("Передивляюся", 10))
            .toBeGreaterThan(getImplicitListWeight("Передивляюся", null));
    });
});
