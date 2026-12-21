import {describe, expect, test} from "vitest";
import {parseRecommendationSettings} from "../../src/features/recommendations/helpers/recommendationFilters";

describe("parseRecommendationSettings preferences", () => {
    test("parses genre boost/mute arrays, novelty and popularity choices", () => {
        const settings = parseRecommendationSettings({
            boostGenre: ["1", "2"],
            muteGenre: ["3"],
            novelty: "prefer",
            popularityPref: "avoid",
        });

        expect(settings.boostGenreIds).toEqual([1, 2]);
        expect(settings.muteGenreIds).toEqual([3]);
        expect(settings.novelty).toBe("prefer");
        expect(settings.popularityPref).toBe("avoid");
    });

    test("drops a genre from mute when it is also boosted (boost wins)", () => {
        const settings = parseRecommendationSettings({boostGenre: ["5"], muteGenre: ["5", "6"]});
        expect(settings.boostGenreIds).toEqual([5]);
        expect(settings.muteGenreIds).toEqual([6]);
    });

    test("falls back to neutral defaults for missing or invalid values", () => {
        const settings = parseRecommendationSettings({novelty: "bogus"});
        expect(settings.novelty).toBe("neutral");
        expect(settings.popularityPref).toBe("neutral");
        expect(settings.boostGenreIds).toEqual([]);
        expect(settings.muteGenreIds).toEqual([]);
    });
});
