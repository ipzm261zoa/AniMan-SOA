import {describe, expect, it} from "vitest";
import {
    isNotificationTab,
    tabTypes,
    typeToTab,
} from "@/features/notifications/helpers/notificationTabs";

describe("tabTypes", () => {
    it("повертає null для «Усі» і типи для решти вкладок", () => {
        expect(tabTypes("all")).toBeNull();
        expect(tabTypes("episode")).toEqual(["ANIME_NEW_EPISODE"]);
        expect(tabTypes("reply")).toEqual(["COMMENT_REPLY"]);
        expect(tabTypes("system")).toEqual(["SYSTEM", "ANIME_ADDED"]);
    });
});

describe("isNotificationTab", () => {
    it("валідує ключ вкладки", () => {
        expect(isNotificationTab("all")).toBe(true);
        expect(isNotificationTab("episode")).toBe(true);
        expect(isNotificationTab("unknown")).toBe(false);
        expect(isNotificationTab(null)).toBe(false);
    });
});

describe("typeToTab", () => {
    it("зіставляє тип сповіщення з вкладкою", () => {
        expect(typeToTab("ANIME_NEW_EPISODE")).toBe("episode");
        expect(typeToTab("COMMENT_REPLY")).toBe("reply");
        expect(typeToTab("SYSTEM")).toBe("system");
        expect(typeToTab("ANIME_ADDED")).toBe("system");
    });
});
