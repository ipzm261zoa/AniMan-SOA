import {describe, expect, test} from "vitest";
import {parseEntityCatalogParams} from "../../src/features/catalog/helpers/entityCatalogParams";

describe("parseEntityCatalogParams", () => {
    test("parses q/sort/types", () => {
        expect(parseEntityCatalogParams({q: "luffy", sort: "appearances", type: "anime"})).toEqual({
            search: "luffy",
            sort: "appearances",
            types: ["anime"],
        });
    });

    test("defaults and trims", () => {
        expect(parseEntityCatalogParams({})).toEqual({search: "", sort: "name", types: []});
        expect(parseEntityCatalogParams({q: "  a  ", sort: "bogus"})).toEqual({search: "a", sort: "name", types: []});
    });

    test("collects MULTIPLE type values (multi-select)", () => {
        expect(parseEntityCatalogParams({type: ["anime", "manga"]})).toEqual({
            search: "",
            sort: "name",
            types: ["anime", "manga"],
        });
    });

    test("trims and drops empty type values", () => {
        expect(parseEntityCatalogParams({type: [" anime ", "", "  "]})).toEqual({search: "", sort: "name", types: ["anime"]});
    });
});
