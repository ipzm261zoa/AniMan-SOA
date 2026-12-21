import {describe, it, expect} from "vitest";
import {buildAnimeWhere, buildMangaWhere, parseCatalogFilters} from "@/lib/helpers/catalog";

type GenreClause = {genres?: unknown};

function genreClauses(where: {AND?: unknown}): GenreClause[] {
    const and = (where.AND ?? []) as GenreClause[];
    return and.filter((clause) => "genres" in clause && clause.genres !== undefined);
}

describe("каталог: режим збігу жанрів", () => {
    it("за замовчуванням режим ТА (all)", () => {
        expect(parseCatalogFilters({genreId: ["1", "2"]}).genreMode).toBe("all");
    });

    it("ТА: кожен вибраний жанр стає окремою умовою (твір має всі)", () => {
        const filters = parseCatalogFilters({genreId: ["1", "2"], genreMode: "all"});
        const clauses = genreClauses(buildAnimeWhere(filters));

        expect(clauses).toHaveLength(2);
        expect(clauses).toContainEqual({genres: {some: {genreId: 1}}});
        expect(clauses).toContainEqual({genres: {some: {genreId: 2}}});
    });

    it("АБО: вибрані жанри стають однією умовою in (твір має будь-який)", () => {
        const filters = parseCatalogFilters({genreId: ["1", "2"], genreMode: "any"});
        const clauses = genreClauses(buildAnimeWhere(filters));

        expect(clauses).toHaveLength(1);
        expect(clauses[0]).toEqual({genres: {some: {genreId: {in: [1, 2]}}}});
    });

    it("манга поводиться так само (ТА за замовчуванням)", () => {
        const filters = parseCatalogFilters({genreId: ["3", "4"]});
        const clauses = genreClauses(buildMangaWhere(filters));

        expect(clauses).toHaveLength(2);
        expect(clauses).toContainEqual({genres: {some: {genreId: 3}}});
    });
});
