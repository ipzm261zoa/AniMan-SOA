import {describe, expect, test} from "vitest";
import {getSearchTypeFromPath, isSearchEntityType, SEARCH_ENTITIES} from "../../src/features/search/types";

describe("search types", () => {
    test("6 типів у фіксованому порядку", () => {
        expect(SEARCH_ENTITIES.map((entity) => entity.type))
            .toEqual(["anime", "manga", "character", "people", "studio", "publisher"]);
    });

    test("isSearchEntityType", () => {
        expect(isSearchEntityType("anime")).toBe(true);
        expect(isSearchEntityType("studio")).toBe(true);
        expect(isSearchEntityType("nope")).toBe(false);
    });

    test("getSearchTypeFromPath: лише точний каталог", () => {
        expect(getSearchTypeFromPath("/anime")).toBe("anime");
        expect(getSearchTypeFromPath("/studio")).toBe("studio");
        expect(getSearchTypeFromPath("/anime/123")).toBeNull();
        expect(getSearchTypeFromPath("/")).toBeNull();
        expect(getSearchTypeFromPath("/recommendations")).toBeNull();
    });
});
