import {describe, expect, test} from "vitest";
import {getDetailTabs} from "../../src/features/entity-detail/helpers/detailSections";

// Чистий юніт-тест умовної логіки вкладок детальної сторінки (Phase 2c). БД не потрібна.
describe("getDetailTabs", () => {
    test("always shows Огляд (active, first) and Обговорення (last)", () => {
        const tabs = getDetailTabs({anime: 0, manga: 0, voices: 0, comments: 0});
        expect(tabs.map((tab) => tab.label)).toEqual(["Огляд", "Обговорення"]);
        expect(tabs[0]).toMatchObject({label: "Огляд", href: "#overview", active: true});
        expect(tabs[tabs.length - 1]).toMatchObject({label: "Обговорення", href: "#discussion", count: 0});
    });

    test("includes works/voices tabs only when count > 0, with anchor + count", () => {
        const tabs = getDetailTabs({anime: 3, manga: 0, voices: 7, comments: 2});
        expect(tabs.map((tab) => tab.label)).toEqual(["Огляд", "Аніме", "Озвучування", "Обговорення"]);
        expect(tabs.find((tab) => tab.label === "Аніме")).toMatchObject({href: "#anime", count: 3});
        expect(tabs.find((tab) => tab.label === "Озвучування")).toMatchObject({href: "#voices", count: 7});
        expect(tabs.some((tab) => tab.label === "Манга")).toBe(false);
    });

    test("full set keeps Огляд · Аніме · Манга · Озвучування · Обговорення order", () => {
        const tabs = getDetailTabs({anime: 1, manga: 1, voices: 1, comments: 1});
        expect(tabs.map((tab) => tab.label)).toEqual(["Огляд", "Аніме", "Манга", "Озвучування", "Обговорення"]);
    });
});
