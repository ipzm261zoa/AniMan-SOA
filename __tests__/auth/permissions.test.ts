import {describe, it, expect} from "vitest";
import {getCapabilities, can, CAPABILITIES, ROLE_CAPABILITIES, type Capability} from "@/features/auth/helpers/permissions";

describe("permissions", () => {
    it("admin має всі можливості, зокрема видалення", () => {
        const caps = getCapabilities(["admin"]);
        expect(can(caps, "content.delete")).toBe(true);
        expect(can(caps, "announcements.manage")).toBe(true);
    });

    it("moderator редагує й модерує, але не видаляє і не керує оголошеннями", () => {
        const caps = getCapabilities(["moderator"]);
        expect(can(caps, "content.edit")).toBe(true);
        expect(can(caps, "community.moderate")).toBe(true);
        expect(can(caps, "content.delete")).toBe(false);
        expect(can(caps, "announcements.manage")).toBe(false);
    });

    it("user не має жодної можливості", () => {
        expect(getCapabilities(["user"])).toHaveLength(0);
        expect(can(getCapabilities(["user"]), "content.edit")).toBe(false);
    });

    it("кілька ролей об'єднують можливості; невідома роль ігнорується", () => {
        expect(can(getCapabilities(["user", "moderator"]), "content.edit")).toBe(true);
        expect(getCapabilities(["ghost"])).toHaveLength(0);
    });
});

describe("permissions: повна матриця можливостей", () => {
    const EXPECTED: Record<string, Capability[]> = {
        user: [],
        moderator: ["content.create", "content.edit", "community.moderate", "suggestions.moderate", "media.audit"],
        admin: [...CAPABILITIES],
    };

    for (const role of ["user", "moderator", "admin"] as const) {
        it(`роль ${role} має точний набір можливостей`, () => {
            expect(new Set(getCapabilities([role]))).toEqual(new Set(EXPECTED[role]));
        });
    }

    it("admin має кожну визначену можливість", () => {
        const caps = getCapabilities(["admin"]);

        for (const capability of CAPABILITIES) {
            expect(can(caps, capability)).toBe(true);
        }
    });

    it("user не має жодної визначеної можливості", () => {
        const caps = getCapabilities(["user"]);

        for (const capability of CAPABILITIES) {
            expect(can(caps, capability)).toBe(false);
        }
    });

    it("getCapabilities прибирає дублікати при повторних ролях", () => {
        expect(getCapabilities(["admin", "admin"])).toHaveLength(CAPABILITIES.length);
    });

    it("can повертає false для undefined або порожнього набору", () => {
        expect(can(undefined, "content.edit")).toBe(false);
        expect(can([], "content.edit")).toBe(false);
    });

    it("ROLE_CAPABILITIES містить лише визначені можливості", () => {
        const valid = new Set<string>(CAPABILITIES);

        for (const caps of Object.values(ROLE_CAPABILITIES)) {
            for (const capability of caps) {
                expect(valid.has(capability)).toBe(true);
            }
        }
    });
});
