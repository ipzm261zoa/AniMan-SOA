import {describe, it, expect} from "vitest";
import {airingStatus} from "@/features/calendar/helpers/airingStatus";

const NOW = new Date("2026-06-10T15:00:00Z"); // 18:00 за Києвом, середа

describe("airingStatus", () => {
    it("минулий час → вже вийшло", () => {
        expect(airingStatus(new Date("2026-06-10T12:00:00Z"), NOW)).toEqual({kind: "aired", label: "вже вийшло"});
    });

    it("рівно зараз → вже вийшло", () => {
        expect(airingStatus(new Date(NOW), NOW).kind).toBe("aired");
    });

    it("сьогодні попереду → сьогодні о HH:MM", () => {
        // 21:00 за Києвом того ж дня
        expect(airingStatus(new Date("2026-06-10T18:00:00Z"), NOW)).toEqual({kind: "today", label: "сьогодні о 21:00"});
    });

    it("інший майбутній день → о HH:MM", () => {
        // 12:00 за Києвом 12 червня
        expect(airingStatus(new Date("2026-06-12T09:00:00Z"), NOW)).toEqual({kind: "future", label: "о 12:00"});
    });

    it("той самий день, але вже за північ київську → інший день (future)", () => {
        // 00:30 за Києвом 11 червня (22:30Z 10-го) — інший календарний день
        expect(airingStatus(new Date("2026-06-10T21:30:00Z"), NOW).kind).toBe("future");
    });
});
