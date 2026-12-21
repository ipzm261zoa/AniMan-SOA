import {describe, expect, test} from "vitest";
import {getGenreAffinity, getGenreIdf} from "../../src/features/recommendations/data/genreAffinity";

describe("genre IDF", () => {
    test("rarer genres get a higher IDF; a genre present in every title gets 0", () => {
        const df = new Map([
            [1, 100], // genre 1 — у всіх 100 тайтлах (нічого не розрізняє)
            [2, 50], //  genre 2 — у половині
            [3, 5], //   genre 3 — рідкісний
        ]);
        const idf = getGenreIdf(df, 100);

        expect(idf.get(1)).toBe(0); // log(100/100) = 0
        expect(idf.get(3)!).toBeGreaterThan(idf.get(2)!);
        expect(idf.get(2)!).toBeGreaterThan(idf.get(1)!);
    });

    test("empty catalogue yields no IDF", () => {
        expect(getGenreIdf(new Map([[1, 0]]), 0).size).toBe(0);
    });
});

describe("genre affinity (IDF-weighted, normalised)", () => {
    // У каталозі жанр 1 — широкий (90/100), жанр 2 — нішевий (5/100). Користувач любить обидва однаково.
    const idf = getGenreIdf(new Map([[1, 90], [2, 5]]), 100);
    const userWeights = new Map([[1, 5], [2, 5]]);

    test("a niche-genre match beats a broad-genre match the user likes equally", () => {
        const broadMatch = getGenreAffinity([1], userWeights, idf);
        const nicheMatch = getGenreAffinity([2], userWeights, idf);

        expect(nicheMatch).toBeGreaterThan(broadMatch);
    });

    test("IDF lets a rare-genre match win even when the user 'likes' a broad genre more (frequency bias)", () => {
        // Накопичена вага до широкого жанру 1 вища, ніж до нішевого 2 — але IDF усе одно піднімає
        // нішевий збіг. Саме це лікує домінування популярного генерика з широкими жанрами.
        const weights = new Map([[1, 10], [2, 3]]);

        expect(getGenreAffinity([2], weights, idf)).toBeGreaterThan(getGenreAffinity([1], weights, idf));
    });

    test("evidence has diminishing returns: 100x more interactions is not 100x the score (guards thin/heavy bias)", () => {
        // Демпфування частоти: 200 переглядів широкого жанру не повинні в 100 разів перебивати 2 перегляди.
        const oneGenreIdf = getGenreIdf(new Map([[1, 10]]), 100);
        const light = getGenreAffinity([1], new Map([[1, 2]]), oneGenreIdf);
        const heavy = getGenreAffinity([1], new Map([[1, 200]]), oneGenreIdf);

        expect(heavy).toBeGreaterThan(light); // більше доказів — вищий бал
        expect(heavy).toBeLessThan(light * 100); // але сублінійно (log-демпфування)
    });

    test("a title with no genres or no IDF data scores 0", () => {
        expect(getGenreAffinity([], userWeights, idf)).toBe(0);
        expect(getGenreAffinity([1], userWeights, new Map())).toBe(0);
    });

    test("only positive user weights count (disliked genres do not add)", () => {
        const weights = new Map([[1, -10], [2, 5]]);
        expect(getGenreAffinity([1], weights, idf)).toBe(0); // negative weight clamped to 0
        expect(getGenreAffinity([2], weights, idf)).toBeGreaterThan(0);
    });
});
