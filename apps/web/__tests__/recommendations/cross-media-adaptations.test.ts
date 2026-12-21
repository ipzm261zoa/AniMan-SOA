import {describe, expect, test} from "vitest";
import {
    getAdaptationSuggestions,
    type AdaptationRelationRow,
} from "../../src/features/recommendations/data/crossMediaAdaptations";

const adaptation = (overrides: Partial<AdaptationRelationRow>): AdaptationRelationRow => ({
    fromAnimeId: null,
    fromMangaId: null,
    toAnimeId: null,
    toMangaId: null,
    relationType: "ADAPTATION",
    ...overrides,
});

describe("cross-media adaptation suggestions", () => {
    const mangaToAnime = adaptation({fromMangaId: 3, toAnimeId: 5});

    test("liked manga suggests its anime adaptation", () => {
        const result = getAdaptationSuggestions([mangaToAnime], {animeIds: [], mangaIds: [3]}, {animeIds: [], mangaIds: [3]});

        expect(result).toEqual([{type: "anime", id: 5, sourceType: "manga", sourceId: 3}]);
    });

    test("works in the reverse direction (liked anime suggests its manga source)", () => {
        const result = getAdaptationSuggestions([mangaToAnime], {animeIds: [5], mangaIds: []}, {animeIds: [5], mangaIds: []});

        expect(result).toEqual([{type: "manga", id: 3, sourceType: "anime", sourceId: 5}]);
    });

    test("does not suggest a target already known to the user", () => {
        const result = getAdaptationSuggestions(
            [mangaToAnime],
            {animeIds: [], mangaIds: [3]},
            {animeIds: [5], mangaIds: [3]},
        );

        expect(result).toEqual([]);
    });

    test("ignores non-ADAPTATION relations", () => {
        const sequel = adaptation({fromMangaId: 3, toAnimeId: 5, relationType: "SEQUEL"});
        const result = getAdaptationSuggestions([sequel], {animeIds: [], mangaIds: [3]}, {animeIds: [], mangaIds: [3]});

        expect(result).toEqual([]);
    });

    test("returns nothing when there is no relation", () => {
        expect(getAdaptationSuggestions([], {animeIds: [], mangaIds: [3]}, {animeIds: [], mangaIds: [3]})).toEqual([]);
    });

    test("dedupes when several relations point to the same target", () => {
        const result = getAdaptationSuggestions(
            [mangaToAnime, adaptation({fromMangaId: 3, toAnimeId: 5})],
            {animeIds: [], mangaIds: [3]},
            {animeIds: [], mangaIds: [3]},
        );

        expect(result).toEqual([{type: "anime", id: 5, sourceType: "manga", sourceId: 3}]);
    });
});
