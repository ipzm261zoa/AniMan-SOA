import type {Prisma} from "@/generated/prisma/client";
import {prisma} from "@/lib/prisma";
import {
    buildAnimeOrderBy,
    buildAnimeWhere,
    buildMangaOrderBy,
    buildMangaWhere,
    createAnimeSearchClause,
    createMangaSearchClause,
    type CatalogFilters,
    type CatalogMediaType,
} from "@/lib/helpers/catalog";
import {normalizePersonName} from "@/lib/helpers/personName";
import {detailHref, type SearchEntityType, type SearchResult} from "@/features/search/types";
import {entityFacts} from "@/features/search/entityFacts";
import {nameTokens} from "@/features/search/aiParse";

function nameWhere(query: string) {
    const normalized = normalizePersonName(query);
    return {
        OR: [
            {nameUa: {contains: query, mode: "insensitive" as const}},
            {nameEn: {contains: query, mode: "insensitive" as const}},
            {nameJp: {contains: query, mode: "insensitive" as const}},
            {normalizedName: {contains: normalized}},
            {aliases: {some: {normalizedName: {contains: normalized}}}},
        ],
    };
}

function averageScore(scores: Array<number | null>): number | null {
    const valid = scores.filter((value): value is number => typeof value === "number");
    if (valid.length === 0) return null;
    return Math.round((valid.reduce((sum, value) => sum + value, 0) / valid.length) * 10) / 10;
}

const animeCardSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    imageUrl: true,
    kind: true,
    status: true,
    dateRelease: true,
    studios: {select: {name: true}},
    genres: {select: {genre: {select: {name: true}}}},
    userAnimeLists: {select: {score: true}},
    reviews: {select: {score: true}},
} satisfies Prisma.AnimeSelect;

const mangaCardSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    imageUrl: true,
    kind: true,
    status: true,
    dateRelease: true,
    publishers: {select: {name: true}},
    genres: {select: {genre: {select: {name: true}}}},
    userMangaLists: {select: {score: true}},
    reviews: {select: {score: true}},
} satisfies Prisma.MangaSelect;

function mapAnimeRow(row: Prisma.AnimeGetPayload<{select: typeof animeCardSelect}>): SearchResult {
    return {
        id: row.id,
        title: row.titleUa ?? row.titleRomaji,
        subtitle: row.titleRomaji,
        imageUrl: row.imageUrl,
        href: detailHref("anime", row.id),
        meta: {
            kind: row.kind,
            status: row.status,
            year: row.dateRelease ? row.dateRelease.getUTCFullYear() : null,
            studio: row.studios?.name ?? null,
            genres: row.genres.map((item) => item.genre.name),
            score: averageScore([...row.userAnimeLists.map((item) => item.score), ...row.reviews.map((item) => item.score)]),
        },
    };
}

function mapMangaRow(row: Prisma.MangaGetPayload<{select: typeof mangaCardSelect}>): SearchResult {
    return {
        id: row.id,
        title: row.titleUa ?? row.titleRomaji,
        subtitle: row.titleRomaji,
        imageUrl: row.imageUrl,
        href: detailHref("manga", row.id),
        meta: {
            kind: row.kind,
            status: row.status,
            year: row.dateRelease ? row.dateRelease.getUTCFullYear() : null,
            studio: row.publishers?.name ?? null,
            genres: row.genres.map((item) => item.genre.name),
            score: averageScore([...row.userMangaLists.map((item) => item.score), ...row.reviews.map((item) => item.score)]),
        },
    };
}

async function searchAnime(query: string, take: number): Promise<SearchResult[]> {
    const where = createAnimeSearchClause(query);
    if (!where) return [];
    const rows = await prisma.anime.findMany({where, take, orderBy: {titleRomaji: "asc"}, select: animeCardSelect});
    return rows.map(mapAnimeRow);
}

async function searchManga(query: string, take: number): Promise<SearchResult[]> {
    const where = createMangaSearchClause(query);
    if (!where) return [];
    const rows = await prisma.manga.findMany({where, take, orderBy: {titleRomaji: "asc"}, select: mangaCardSelect});
    return rows.map(mapMangaRow);
}

// Топ медіа за атрибутними фільтрами (для інлайн-прев'ю AI-пошуку). Порядок — як «популярні» в каталозі.
export async function getFilteredMediaPreview(
    mediaType: CatalogMediaType,
    filters: CatalogFilters,
    take: number,
): Promise<SearchResult[]> {
    if (mediaType === "anime") {
        const rows = await prisma.anime.findMany({
            where: buildAnimeWhere(filters),
            take,
            orderBy: buildAnimeOrderBy("popularity-desc"),
            select: animeCardSelect,
        });
        return rows.map(mapAnimeRow);
    }
    const rows = await prisma.manga.findMany({
        where: buildMangaWhere(filters),
        take,
        orderBy: buildMangaOrderBy("popularity-desc"),
        select: mangaCardSelect,
    });
    return rows.map(mapMangaRow);
}

async function searchCharacters(query: string, take: number): Promise<SearchResult[]> {
    const rows = await prisma.characters.findMany({
        where: nameWhere(query),
        take,
        orderBy: {nameEn: "asc"},
        select: {id: true, nameUa: true, nameEn: true, imageUrl: true, _count: {select: {animes: true, mangas: true}}},
    });
    return rows.map((row) => ({
        id: row.id,
        title: row.nameUa ?? row.nameEn,
        subtitle: row.nameEn,
        imageUrl: row.imageUrl,
        href: detailHref("character", row.id),
        meta: {facts: entityFacts("character", {anime: row._count.animes, manga: row._count.mangas})},
    }));
}

async function searchPeople(query: string, take: number): Promise<SearchResult[]> {
    const rows = await prisma.people.findMany({
        where: nameWhere(query),
        take,
        orderBy: {nameEn: "asc"},
        select: {id: true, nameUa: true, nameEn: true, imageUrl: true, _count: {select: {animeWorks: true, mangaWorks: true, voiceRoles: true}}},
    });
    return rows.map((row) => ({
        id: row.id,
        title: row.nameUa ?? row.nameEn,
        subtitle: row.nameEn,
        imageUrl: row.imageUrl,
        href: detailHref("people", row.id),
        meta: {facts: entityFacts("people", {voice: row._count.voiceRoles, works: row._count.animeWorks + row._count.mangaWorks})},
    }));
}

async function searchStudios(query: string, take: number): Promise<SearchResult[]> {
    const rows = await prisma.studios.findMany({
        where: {name: {contains: query, mode: "insensitive"}},
        take,
        orderBy: {name: "asc"},
        select: {id: true, name: true, logoUrl: true, _count: {select: {animes: true}}},
    });
    return rows.map((row) => ({
        id: row.id,
        title: row.name,
        imageUrl: row.logoUrl,
        href: detailHref("studio", row.id),
        meta: {facts: entityFacts("studio", {anime: row._count.animes})},
    }));
}

async function searchPublishers(query: string, take: number): Promise<SearchResult[]> {
    const rows = await prisma.publishers.findMany({
        where: {name: {contains: query, mode: "insensitive"}},
        take,
        orderBy: {name: "asc"},
        select: {id: true, name: true, _count: {select: {mangas: true}}},
    });
    return rows.map((row) => ({
        id: row.id,
        title: row.name,
        href: detailHref("publisher", row.id),
        meta: {facts: entityFacts("publisher", {manga: row._count.mangas})},
    }));
}

const SEARCHERS: Record<SearchEntityType, (query: string, take: number) => Promise<SearchResult[]>> = {
    anime: searchAnime,
    manga: searchManga,
    character: searchCharacters,
    people: searchPeople,
    studio: searchStudios,
    publisher: searchPublishers,
};

export async function searchByType(type: SearchEntityType, query: string, take = 10): Promise<SearchResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];
    return SEARCHERS[type](trimmed, take);
}

// Fallback-пошук по окремих токенах імені — коли точний `searchByType` не дав збігу
// через інший порядок слів / ініціали (напр. «Monkey D. Luffy» проти «Luffy Monkey» у БД).
// Результати об'єднуються; релевантність далі визначає pickBestMatch.
export async function searchByTokens(type: SearchEntityType, query: string, take = 8): Promise<SearchResult[]> {
    const tokens = nameTokens(query);
    if (tokens.length === 0) return [];

    const seen = new Set<number>();
    const merged: SearchResult[] = [];
    for (const token of tokens) {
        const matches = await searchByType(type, token, take);
        for (const match of matches) {
            if (!seen.has(match.id)) {
                seen.add(match.id);
                merged.push(match);
            }
        }
        if (merged.length >= take * 2) break;
    }
    return merged.slice(0, take * 2);
}
