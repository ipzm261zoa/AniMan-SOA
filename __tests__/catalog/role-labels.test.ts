import {describe, expect, test} from "vitest";
import {ROLE_TYPE_LABELS, ROLE_TYPE_ORDER, roleTypeLabel} from "../../src/features/people/data/roleMapping";

describe("roleTypeLabel", () => {
    test("maps enum values to Ukrainian labels", () => {
        expect(roleTypeLabel("DIRECTOR")).toBe("Режисер");
        expect(roleTypeLabel("CHARACTER_DESIGN")).toBe("Дизайн персонажів");
        expect(roleTypeLabel("SOUND")).toBe("Звук");
        expect(roleTypeLabel("TRANSLATION")).toBe("Переклад");
        expect(roleTypeLabel("OTHER")).toBe("Інше");
    });

    test("order list covers exactly the labelled values, no duplicates", () => {
        expect(ROLE_TYPE_ORDER.length).toBe(Object.keys(ROLE_TYPE_LABELS).length);
        expect(new Set(ROLE_TYPE_ORDER).size).toBe(ROLE_TYPE_ORDER.length);
        for (const roleType of ROLE_TYPE_ORDER) {
            expect(ROLE_TYPE_LABELS[roleType]).toBeTruthy();
        }
    });
});
