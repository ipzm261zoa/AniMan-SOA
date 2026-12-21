import {describe, it, expect} from "vitest";
import {mapAniListStatus} from "@/features/calendar/helpers/lifecycleStatus";

describe("mapAniListStatus", () => {
    it("мапить відомі статуси AniList", () => {
        expect(mapAniListStatus("NOT_YET_RELEASED")).toBe("Анонсовано");
        expect(mapAniListStatus("RELEASING")).toBe("Виходить");
        expect(mapAniListStatus("FINISHED")).toBe("Релізовано");
    });

    it("повертає null для невідомих / порожніх", () => {
        expect(mapAniListStatus("CANCELLED")).toBeNull();
        expect(mapAniListStatus("HIATUS")).toBeNull();
        expect(mapAniListStatus(null)).toBeNull();
        expect(mapAniListStatus(undefined)).toBeNull();
        expect(mapAniListStatus("")).toBeNull();
    });
});
