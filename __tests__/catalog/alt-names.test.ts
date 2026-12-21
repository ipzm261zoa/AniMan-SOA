import {describe, expect, test} from "vitest";
import {getVisibleAltNames} from "../../src/features/entity-detail/helpers/altNames";

const base = {nameUa: "Лелуш", nameEn: "Lelouch", nameJp: "ルルーシュ", altName: null, aliases: [] as {name: string; isPrimary: boolean}[]};

describe("getVisibleAltNames", () => {
    test("collects alt names, drops main names and duplicates, case-insensitive", () => {
        expect(getVisibleAltNames({...base, altName: "Zero\nlelouch", aliases: [{name: "Зеро", isPrimary: false}]}))
            .toEqual(["Zero", "Зеро"]);
    });

    test("skips primary aliases and empty values", () => {
        expect(getVisibleAltNames({...base, altName: "  ", aliases: [{name: "Main", isPrimary: true}]})).toEqual([]);
    });
});
