import {describe, it, expect} from "vitest";
import {formatRelativeUk, pluralUk} from "@/features/notifications/helpers/relativeTime";

const now = new Date("2026-06-06T12:00:00Z");

describe("pluralUk", () => {
    it("обирає українські форми", () => {
        const forms: [string, string, string] = ["день", "дні", "днів"];
        expect(pluralUk(1, forms)).toBe("день");
        expect(pluralUk(2, forms)).toBe("дні");
        expect(pluralUk(5, forms)).toBe("днів");
        expect(pluralUk(11, forms)).toBe("днів");
        expect(pluralUk(21, forms)).toBe("день");
        expect(pluralUk(22, forms)).toBe("дні");
    });
});

describe("formatRelativeUk", () => {
    it("щойно (<1 хв)", () => {
        expect(formatRelativeUk(new Date("2026-06-06T11:59:30Z"), now)).toBe("щойно");
    });
    it("хвилини", () => {
        expect(formatRelativeUk(new Date("2026-06-06T11:55:00Z"), now)).toBe("5 хвилин тому");
        expect(formatRelativeUk(new Date("2026-06-06T11:59:00Z"), now)).toBe("1 хвилину тому");
    });
    it("години", () => {
        expect(formatRelativeUk(new Date("2026-06-06T09:00:00Z"), now)).toBe("3 години тому");
    });
    it("вчора (1 день)", () => {
        expect(formatRelativeUk(new Date("2026-06-05T10:00:00Z"), now)).toBe("вчора");
    });
    it("дні (<тиждень)", () => {
        expect(formatRelativeUk(new Date("2026-06-03T12:00:00Z"), now)).toBe("3 дні тому");
    });
    it("дата (>тиждень)", () => {
        expect(formatRelativeUk(new Date("2026-05-01T10:00:00Z"), now)).toBe("01.05.2026");
    });
});
