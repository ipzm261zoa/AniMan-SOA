import {describe, it, expect} from "vitest";
import {
    addKyivDays,
    kyivDateKey,
    kyivStartOfDay,
    kyivStartOfWeek,
    kyivTimeLabel,
    kyivWeekDays,
    kyivWeekRange,
    kyivWeekdayLabel,
    parseKyivWeekStart,
    shiftKyivWeeks,
} from "@/features/calendar/helpers/kyivTime";

describe("kyivTime", () => {
    it("kyivStartOfWeek → понеділок 00:00 за Києвом (літо, UTC+3)", () => {
        const start = kyivStartOfWeek(new Date("2026-06-10T15:00:00Z")); // середа
        expect(start.toISOString()).toBe("2026-06-07T21:00:00.000Z");
        expect(kyivWeekdayLabel(start)).toBe("Понеділок");
        expect(kyivDateKey(start)).toBe("2026-06-08");
    });

    it("kyivStartOfWeek → понеділок 00:00 за Києвом (зима, UTC+2)", () => {
        const start = kyivStartOfWeek(new Date("2026-01-14T15:00:00Z"));
        expect(start.toISOString()).toBe("2026-01-11T22:00:00.000Z");
        expect(kyivDateKey(start)).toBe("2026-01-12");
    });

    it("kyivDateKey переходить добу опівночі за Києвом", () => {
        expect(kyivDateKey(new Date("2026-06-10T20:00:00Z"))).toBe("2026-06-10"); // 23:00 Київ
        expect(kyivDateKey(new Date("2026-06-10T21:30:00Z"))).toBe("2026-06-11"); // 00:30 наступного дня
    });

    it("kyivTimeLabel форматує київський час", () => {
        expect(kyivTimeLabel(new Date("2026-06-10T15:00:00Z"))).toBe("18:00");
    });

    it("kyivWeekRange охоплює 7 київських днів", () => {
        const start = kyivStartOfWeek(new Date("2026-06-10T15:00:00Z"));
        const {startUtc, endUtc} = kyivWeekRange(start);
        expect(startUtc.toISOString()).toBe("2026-06-07T21:00:00.000Z");
        expect(endUtc.toISOString()).toBe("2026-06-14T21:00:00.000Z");
    });

    it("shiftKyivWeeks зсуває цілими тижнями", () => {
        const start = kyivStartOfWeek(new Date("2026-06-10T15:00:00Z"));
        expect(shiftKyivWeeks(start, 1).toISOString()).toBe("2026-06-14T21:00:00.000Z");
        expect(shiftKyivWeeks(start, -1).toISOString()).toBe("2026-05-31T21:00:00.000Z");
    });

    it("kyivWeekDays повертає 7 початків днів", () => {
        const start = kyivStartOfWeek(new Date("2026-06-10T15:00:00Z"));
        const days = kyivWeekDays(start);
        expect(days).toHaveLength(7);
        expect(days[0].toISOString()).toBe("2026-06-07T21:00:00.000Z");
        expect(kyivDateKey(days[6])).toBe("2026-06-14"); // неділя
    });

    it("parseKyivWeekStart парсить ?week= і має фолбек", () => {
        const now = new Date("2026-06-10T15:00:00Z");
        expect(parseKyivWeekStart("2026-06-08", now).toISOString()).toBe("2026-06-07T21:00:00.000Z");
        expect(parseKyivWeekStart(undefined, now).toISOString()).toBe("2026-06-07T21:00:00.000Z");
        expect(parseKyivWeekStart("garbage", now).toISOString()).toBe("2026-06-07T21:00:00.000Z");
    });

    it("kyivStartOfDay → 00:00 київського дня", () => {
        expect(kyivStartOfDay(new Date("2026-06-10T15:00:00Z")).toISOString()).toBe("2026-06-09T21:00:00.000Z");
        expect(kyivStartOfDay(new Date("2026-06-10T21:30:00Z")).toISOString()).toBe("2026-06-10T21:00:00.000Z");
    });

    it("addKyivDays зсуває цілими днями", () => {
        const start = kyivStartOfDay(new Date("2026-06-10T15:00:00Z"));
        expect(addKyivDays(start, 1).toISOString()).toBe("2026-06-10T21:00:00.000Z");
        expect(addKyivDays(start, 28).toISOString()).toBe("2026-07-07T21:00:00.000Z");
    });
});
