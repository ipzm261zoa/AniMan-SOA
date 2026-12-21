import {describe, expect, test} from "vitest";
import {dedupeByFranchise, mmrRerank, type MmrItem} from "../../src/features/recommendations/data/mmrRerank";
import {
    getBayesianRating,
    percentileThreshold,
    selectHiddenGems,
} from "../../src/features/recommendations/data/hiddenGems";
import {
    getSeasonFromDate,
    getSeasonYear,
    selectSeasonalCandidates,
} from "../../src/features/recommendations/data/season";

describe("MMR diversity rerank", () => {
    const items: MmrItem<string>[] = [
        {item: "A", relevance: 1.0, genreIds: [1]},
        {item: "B", relevance: 0.9, genreIds: [1]},
        {item: "C", relevance: 0.5, genreIds: [2]},
        {item: "D", relevance: 0.4, genreIds: [3]},
    ];

    test("covers more genres than a pure top-N by relevance", () => {
        const pureTop2 = [...items].sort((left, right) => right.relevance - left.relevance).slice(0, 2);
        const distinctPure = new Set(pureTop2.flatMap((entry) => entry.genreIds)).size;

        const reranked = mmrRerank(items, {lambda: 0.7, limit: 2});
        const distinctMmr = new Set(reranked.flatMap((entry) => entry.genreIds)).size;

        expect(distinctMmr).toBeGreaterThan(distinctPure);
    });

    test("does not destroy relevance — the top item stays first", () => {
        expect(mmrRerank(items, {lambda: 0.7})[0].item).toBe("A");
    });

    test("λ = 1 reduces to pure relevance order", () => {
        expect(mmrRerank(items, {lambda: 1}).map((entry) => entry.item)).toEqual(["A", "B", "C", "D"]);
    });

    test("is deterministic for a fixed input", () => {
        expect(mmrRerank(items, {lambda: 0.5})).toEqual(mmrRerank(items, {lambda: 0.5}));
    });

    test("franchise dedup keeps the highest-relevance title per franchise; keyless items survive", () => {
        const withDuplicates: MmrItem<string>[] = [
            {item: "S1", relevance: 0.9, genreIds: [1], franchiseKey: "naruto"},
            {item: "S2", relevance: 0.7, genreIds: [1], franchiseKey: "naruto"},
            {item: "X", relevance: 0.5, genreIds: [2], franchiseKey: null},
            {item: "Y", relevance: 0.4, genreIds: [3]},
        ];

        expect(dedupeByFranchise(withDuplicates).map((entry) => entry.item)).toEqual(["S1", "X", "Y"]);
        expect(dedupeByFranchise([
            {item: "low", relevance: 0.3, genreIds: [1], franchiseKey: "k"},
            {item: "high", relevance: 0.9, genreIds: [1], franchiseKey: "k"},
        ]).map((entry) => entry.item)).toEqual(["high"]);
    });
});

describe("hidden gems — Bayesian shrinkage + selection", () => {
    test("few votes are pulled toward the global mean; many votes stay near the title average", () => {
        const globalMean = 6;
        const fewVotes = getBayesianRating(10, 1, globalMean);
        const manyVotes = getBayesianRating(10, 500, globalMean);

        expect(Math.abs(fewVotes - globalMean)).toBeLessThan(Math.abs(manyVotes - globalMean));
        expect(manyVotes).toBeGreaterThan(fewVotes);
        expect(getBayesianRating(null, 100, globalMean)).toBe(globalMean);
        expect(getBayesianRating(9, 0, globalMean)).toBe(globalMean);
    });

    test("percentile threshold picks the value at the requested rank", () => {
        expect(percentileThreshold([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.25)).toBe(3);
    });

    test("selects high shrunk-rating + low popularity, drops popular / low-rated / few-vote", () => {
        const gems = selectHiddenGems(
            [
                {item: "gem", averageRating: 9, ratingCount: 40, popularity: 1, genreIds: [1]},
                {item: "popular", averageRating: 9, ratingCount: 40, popularity: 100, genreIds: [1]},
                {item: "mediocre", averageRating: 5, ratingCount: 40, popularity: 1, genreIds: [1]},
                {item: "onevote", averageRating: 10, ratingCount: 1, popularity: 1, genreIds: [1]},
            ],
            {globalMean: 6},
        ).map((gem) => gem.item);

        expect(gems).toContain("gem");
        expect(gems).not.toContain("popular");
        expect(gems).not.toContain("mediocre");
        expect(gems).not.toContain("onevote");
    });

    test("an unrated title is never a gem, even when the catalogue mean is high", () => {
        // Регресія: у каталозі з малою кількістю оцінок globalMean високий (тут 8.86), тож
        // неоцінений тайтл успадковував його й хибно потрапляв у перлини попри 0 оцінок.
        const gems = selectHiddenGems(
            [
                {item: "unrated", averageRating: null, ratingCount: 0, popularity: 0, genreIds: [1]},
                {item: "real", averageRating: 9, ratingCount: 40, popularity: 0, genreIds: [1]},
            ],
            {globalMean: 8.86},
        ).map((gem) => gem.item);

        expect(gems).not.toContain("unrated");
        expect(gems).toContain("real");
    });

    test("respects exclusions and ranks affinity matches first", () => {
        const candidates = [
            {item: "g1", averageRating: 9, ratingCount: 40, popularity: 1, genreIds: [2]},
            {item: "g2", averageRating: 9, ratingCount: 40, popularity: 1, genreIds: [1]},
        ];

        expect(selectHiddenGems(candidates, {globalMean: 6, affinityGenreIds: new Set([1])})[0].item).toBe("g2");
        expect(selectHiddenGems(candidates, {globalMean: 6, excludedGenreIds: new Set([1])}).map((gem) => gem.item)).toEqual(["g1"]);
    });
});

describe("season derivation + seasonal rail", () => {
    test("derives the season from several mock dates", () => {
        expect(getSeasonFromDate(new Date(Date.UTC(2026, 0, 15)))).toBe("WINTER");
        expect(getSeasonFromDate(new Date(Date.UTC(2026, 3, 15)))).toBe("SPRING");
        expect(getSeasonFromDate(new Date(Date.UTC(2026, 6, 15)))).toBe("SUMMER");
        expect(getSeasonFromDate(new Date(Date.UTC(2026, 9, 15)))).toBe("FALL");
        expect(getSeasonFromDate(new Date(Date.UTC(2026, 11, 15)))).toBe("WINTER");
        expect(getSeasonYear(new Date(Date.UTC(2026, 11, 15)))).toBe(2027);
        expect(getSeasonYear(new Date(Date.UTC(2026, 0, 15)))).toBe(2026);
    });

    test("selects current-season / ongoing titles, excludes known and blocked genres", () => {
        const inSeason = new Date(Date.UTC(2026, 3, 10));
        const outSeason = new Date(Date.UTC(2025, 6, 10));
        const result = selectSeasonalCandidates(
            [
                {item: "spring-rel", id: 1, dateRelease: inSeason, status: "Вийшло", genreIds: [1]},
                {item: "old", id: 2, dateRelease: outSeason, status: "Вийшло", genreIds: [1]},
                {item: "ongoing", id: 3, dateRelease: outSeason, status: "Онгоїнг", genreIds: [1]},
                {item: "known", id: 4, dateRelease: inSeason, status: "Вийшло", genreIds: [1]},
                {item: "blocked", id: 5, dateRelease: inSeason, status: "Вийшло", genreIds: [9]},
            ],
            {season: "SPRING", year: 2026, knownIds: new Set([4]), excludedGenreIds: new Set([9])},
        );

        expect(result).toEqual(["spring-rel", "ongoing"]);
    });
});
