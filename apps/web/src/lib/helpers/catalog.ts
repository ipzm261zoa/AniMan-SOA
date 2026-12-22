import type {CandidateCriteria, NumberRange} from "@animan/contracts";
import type {Prisma} from "@/generated/prisma/client";
import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";

export type CatalogSearchParams = Record<string, string | string[] | undefined>;
export type CatalogMediaType = "anime" | "manga";

export type CatalogRangeOption = {
    value: string;
    label: string;
};

export type CatalogFilters = {
    query: string;
    listStatuses: string[];
    statuses: string[];
    kinds: string[];
    ratings: string[];
    genreIds: number[];
    genreMode: "all" | "any";
    excludeGenreIds: number[];
    studioIds: number[];
    publisherIds: number[];
    peopleIds: number[];
    yearRanges: string[];
    episodeRanges: string[];
    durationRanges: string[];
    sort: string;
};

export type CatalogFilterOptions = {
    statuses: string[];
    kinds: string[];
    ratings?: string[];
    genres: {
        id: number;
        name: string;
    }[];
    studios?: {id: number; name: string}[];
    publishers?: {id: number; name: string}[];
};

export type CatalogPagination = {
    page: number;
    perPage: number;
};

export type CatalogPage<T> = {
    items: T[];
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
};

export const DEFAULT_CATALOG_PER_PAGE = 30;
const MAX_CATALOG_PER_PAGE = 100;

export const YEAR_RANGE_OPTIONS: CatalogRangeOption[] = [
    {value: "2026", label: "2026"},
    {value: "2025", label: "2025"},
    {value: "2024-2023", label: "2024-2023"},
    {value: "2022-2018", label: "2022-2018"},
    {value: "2017-2010", label: "2017-2010"},
    {value: "2010-2000", label: "2010-2000"},
    {value: "1990s", label: "1990-х роки"},
    {value: "1980s", label: "1980-х роки"},
    {value: "older", label: "Більш старі"},
];

export const ANIME_EPISODE_RANGE_OPTIONS: CatalogRangeOption[] = [
    {value: "short", label: "Короткі, до 13 епізодів"},
    {value: "medium", label: "Середні, до 24 епізодів"},
    {value: "long", label: "Довгі, більше 30 епізодів"},
];

export const ANIME_DURATION_RANGE_OPTIONS: CatalogRangeOption[] = [
    {value: "short", label: "До 10 хв"},
    {value: "medium", label: "До 30 хв"},
    {value: "long", label: "Більше 30 хв"},
];

function getParam(searchParams: CatalogSearchParams, key: string) {
    const value = searchParams[key];

    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getParams(searchParams: CatalogSearchParams, key: string) {
    const value = searchParams[key];
    const values = Array.isArray(value) ? value : value ? [value] : [];

    return values.map((item) => item.trim()).filter(Boolean);
}

function getNumberParams(searchParams: CatalogSearchParams, key: string) {
    return getParams(searchParams, key)
        .map(Number)
        .filter((value) => Number.isInteger(value) && value > 0);
}

export function parseCatalogFilters(searchParams: CatalogSearchParams): CatalogFilters {
    return {
        query: getParam(searchParams, "q").trim(),
        listStatuses: getParams(searchParams, "listStatus"),
        statuses: getParams(searchParams, "status"),
        kinds: getParams(searchParams, "kind"),
        ratings: getParams(searchParams, "rating"),
        genreIds: getNumberParams(searchParams, "genreId"),
        genreMode: getParam(searchParams, "genreMode") === "any" ? "any" : "all",
        excludeGenreIds: getNumberParams(searchParams, "excludeGenreId"),
        studioIds: getNumberParams(searchParams, "studioId"),
        publisherIds: getNumberParams(searchParams, "publisherId"),
        peopleIds: getNumberParams(searchParams, "peopleId"),
        yearRanges: getParams(searchParams, "year"),
        episodeRanges: getParams(searchParams, "episodes"),
        durationRanges: getParams(searchParams, "duration"),
        sort: getParam(searchParams, "sort").trim() || "rating-desc",
    };
}

// Серіалізує витягнуті AI-фільтри в URL каталогу, щоб каталог відтворив той самий набір.
export function aiFiltersToCatalogUrl(filters: CatalogFilters, mediaType: CatalogMediaType): string {
    const params = new URLSearchParams();

    const appendValues = (key: string, values: string[]) => {
        for (const value of values) {
            params.append(key, value);
        }
    };

    const appendNumbers = (key: string, values: number[]) => {
        for (const value of values) {
            params.append(key, String(value));
        }
    };

    if (filters.query) {
        params.append("q", filters.query);
    }

    appendNumbers("genreId", filters.genreIds);
    if (filters.genreMode === "any") {
        params.append("genreMode", "any");
    }
    appendNumbers("excludeGenreId", filters.excludeGenreIds);

    if (mediaType === "anime") {
        appendNumbers("studioId", filters.studioIds);
        appendValues("rating", filters.ratings);
        appendValues("episodes", filters.episodeRanges);
        appendValues("duration", filters.durationRanges);
    } else {
        appendNumbers("publisherId", filters.publisherIds);
    }

    appendNumbers("peopleId", filters.peopleIds);
    appendValues("status", filters.statuses);
    appendValues("kind", filters.kinds);
    appendValues("year", filters.yearRanges);
    appendValues("listStatus", filters.listStatuses);

    if (filters.sort && filters.sort !== "rating-desc") {
        params.append("sort", filters.sort);
    }

    const query = params.toString();
    return query ? `/${mediaType}?${query}` : `/${mediaType}`;
}

export function parseCatalogPagination(
    searchParams: CatalogSearchParams,
    defaultPerPage = DEFAULT_CATALOG_PER_PAGE,
): CatalogPagination {
    const pageValue = Number(getParam(searchParams, "page"));
    const perPageValue = Number(getParam(searchParams, "perPage"));

    const page = Number.isInteger(pageValue) && pageValue > 0 ? pageValue : 1;
    const perPage = Number.isInteger(perPageValue) && perPageValue > 0
        ? Math.min(perPageValue, MAX_CATALOG_PER_PAGE)
        : defaultPerPage;

    return {page, perPage};
}

// Clamps the requested page against the real total so out-of-range pages resolve to the last page.
export function resolveCatalogPage(pagination: CatalogPagination, total: number) {
    const perPage = pagination.perPage > 0 ? pagination.perPage : DEFAULT_CATALOG_PER_PAGE;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const page = Math.min(Math.max(1, pagination.page), totalPages);

    return {page, perPage, totalPages};
}

export function isComputedCatalogSort(sort: string) {
    return sort === "rating-desc" || sort === "random";
}

export function createAnimeSearchClause(query: string): Prisma.AnimeWhereInput | null {
    const normalizedQuery = normalizeMediaTitle(query);
    if (!normalizedQuery) return null;

    return {
        OR: [
            {titleUa: {contains: query, mode: "insensitive"}},
            {titleRomaji: {contains: query, mode: "insensitive"}},
            {titleEn: {contains: query, mode: "insensitive"}},
            {titleJp: {contains: query, mode: "insensitive"}},
            {normalizedTitle: {contains: normalizedQuery}},
            {titleAliases: {some: {normalizedTitle: {contains: normalizedQuery}}}},
        ],
    };
}

export function createMangaSearchClause(query: string): Prisma.MangaWhereInput | null {
    const normalizedQuery = normalizeMediaTitle(query);
    if (!normalizedQuery) return null;

    return {
        OR: [
            {titleUa: {contains: query, mode: "insensitive"}},
            {titleRomaji: {contains: query, mode: "insensitive"}},
            {titleEn: {contains: query, mode: "insensitive"}},
            {titleJp: {contains: query, mode: "insensitive"}},
            {normalizedTitle: {contains: normalizedQuery}},
            {titleAliases: {some: {normalizedTitle: {contains: normalizedQuery}}}},
        ],
    };
}

function getYearRange(value: string): NumberRange | null {
    switch (value) {
        case "2026":
            return {min: 2026, max: 2026};
        case "2025":
            return {min: 2025, max: 2025};
        case "2024-2023":
            return {min: 2023, max: 2024};
        case "2022-2018":
            return {min: 2018, max: 2022};
        case "2017-2010":
            return {min: 2010, max: 2017};
        case "2010-2000":
            return {min: 2000, max: 2010};
        case "1990s":
            return {min: 1990, max: 1999};
        case "1980s":
            return {min: 1980, max: 1989};
        case "older":
            return {max: 1979};
        default:
            return null;
    }
}

function getEpisodeRange(value: string): NumberRange | null {
    switch (value) {
        case "short":
            return {min: 1, max: 13};
        case "medium":
            return {min: 14, max: 24};
        case "long":
            return {min: 31};
        default:
            return null;
    }
}

function getDurationRange(value: string): NumberRange | null {
    switch (value) {
        case "short":
            return {min: 1, max: 10};
        case "medium":
            return {min: 11, max: 30};
        case "long":
            return {min: 31};
        default:
            return null;
    }
}

function createNumberRangeFilter(range: NumberRange) {
    return {
        ...(range.min ? {gte: range.min} : {}),
        ...(range.max ? {lte: range.max} : {}),
    };
}

function createDateRangeFilter(range: NumberRange) {
    return {
        ...(range.min ? {gte: new Date(Date.UTC(range.min, 0, 1))} : {}),
        ...(range.max ? {lte: new Date(Date.UTC(range.max, 11, 31, 23, 59, 59))} : {}),
    };
}

function createDateRangeClauses(values: string[]) {
    return values
        .map(getYearRange)
        .filter((range): range is NumberRange => Boolean(range))
        .map((range) => ({dateRelease: createDateRangeFilter(range)}));
}

function createNumberRangeClauses(field: "episodes" | "duration", values: string[], getRange: (value: string) => NumberRange | null) {
    return values
        .map(getRange)
        .filter((range): range is NumberRange => Boolean(range))
        .map((range) => ({[field]: createNumberRangeFilter(range)}));
}

/// Готує умови відбору для recommendation-service: коди фільтрів стають числовими межами.
export function toCandidateCriteria(filters: CatalogFilters): CandidateCriteria {
    const toRanges = (values: string[], getRange: (value: string) => NumberRange | null) =>
        values.map(getRange).filter((range) => range !== null);
    const normalized = normalizeMediaTitle(filters.query);

    return {
        query: normalized ? {text: filters.query, normalized} : null,
        statuses: filters.statuses,
        kinds: filters.kinds,
        ratings: filters.ratings,
        genreIds: filters.genreIds,
        genreMode: filters.genreMode,
        excludeGenreIds: filters.excludeGenreIds,
        studioIds: filters.studioIds,
        publisherIds: filters.publisherIds,
        peopleIds: filters.peopleIds,
        years: toRanges(filters.yearRanges, getYearRange),
        episodes: toRanges(filters.episodeRanges, getEpisodeRange),
        durations: toRanges(filters.durationRanges, getDurationRange),
    };
}

export function buildAnimeWhere(filters: CatalogFilters, userId?: string | null): Prisma.AnimeWhereInput {
    const and: Prisma.AnimeWhereInput[] = [];
    const yearClauses = createDateRangeClauses(filters.yearRanges);
    const episodeClauses = createNumberRangeClauses("episodes", filters.episodeRanges, getEpisodeRange);
    const durationClauses = createNumberRangeClauses("duration", filters.durationRanges, getDurationRange);
    const searchClause = createAnimeSearchClause(filters.query);

    if (searchClause) {
        and.push(searchClause);
    }

    if (filters.statuses.length > 0) {
        and.push({status: {in: filters.statuses}});
    }

    if (userId && filters.listStatuses.length > 0) {
        and.push({userAnimeLists: {some: {userId, status: {in: filters.listStatuses}}}});
    }

    if (filters.kinds.length > 0) {
        and.push({kind: {in: filters.kinds}});
    }

    if (filters.ratings.length > 0) {
        and.push({rating: {in: filters.ratings}});
    }

    if (filters.genreIds.length > 0) {
        if (filters.genreMode === "any") {
            and.push({genres: {some: {genreId: {in: filters.genreIds}}}});
        } else {
            for (const genreId of filters.genreIds) {
                and.push({genres: {some: {genreId}}});
            }
        }
    }

    if (filters.excludeGenreIds.length > 0) {
        and.push({genres: {none: {genreId: {in: filters.excludeGenreIds}}}});
    }

    if (filters.studioIds.length > 0) {
        and.push({studioId: {in: filters.studioIds}});
    }

    if (filters.peopleIds.length > 0) {
        and.push({staff: {some: {peopleId: {in: filters.peopleIds}}}});
    }

    if (yearClauses.length > 0) {
        and.push({OR: yearClauses});
    }

    if (episodeClauses.length > 0) {
        and.push({OR: episodeClauses});
    }

    if (durationClauses.length > 0) {
        and.push({OR: durationClauses});
    }

    return and.length > 0 ? {AND: and} : {};
}

export function buildMangaWhere(filters: CatalogFilters, userId?: string | null): Prisma.MangaWhereInput {
    const and: Prisma.MangaWhereInput[] = [];
    const yearClauses = createDateRangeClauses(filters.yearRanges);
    const searchClause = createMangaSearchClause(filters.query);

    if (searchClause) {
        and.push(searchClause);
    }

    if (filters.statuses.length > 0) {
        and.push({status: {in: filters.statuses}});
    }

    if (userId && filters.listStatuses.length > 0) {
        and.push({userMangaLists: {some: {userId, status: {in: filters.listStatuses}}}});
    }

    if (filters.kinds.length > 0) {
        and.push({kind: {in: filters.kinds}});
    }

    if (filters.genreIds.length > 0) {
        if (filters.genreMode === "any") {
            and.push({genres: {some: {genreId: {in: filters.genreIds}}}});
        } else {
            for (const genreId of filters.genreIds) {
                and.push({genres: {some: {genreId}}});
            }
        }
    }

    if (filters.excludeGenreIds.length > 0) {
        and.push({genres: {none: {genreId: {in: filters.excludeGenreIds}}}});
    }

    if (filters.publisherIds.length > 0) {
        and.push({publisherId: {in: filters.publisherIds}});
    }

    if (filters.peopleIds.length > 0) {
        and.push({staff: {some: {peopleId: {in: filters.peopleIds}}}});
    }

    if (yearClauses.length > 0) {
        and.push({OR: yearClauses});
    }

    return and.length > 0 ? {AND: and} : {};
}

type AnimeOrderBy = Prisma.AnimeOrderByWithRelationInput | Prisma.AnimeOrderByWithRelationInput[];
type MangaOrderBy = Prisma.MangaOrderByWithRelationInput | Prisma.MangaOrderByWithRelationInput[];

type ScoreItem = {
    score: number | null;
};

type ComputedSortItem = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    userAnimeLists?: ScoreItem[];
    userMangaLists?: ScoreItem[];
    reviews?: ScoreItem[];
};

function getAverageCatalogScore(item: ComputedSortItem, listKey: "userAnimeLists" | "userMangaLists") {
    const scores = [
        ...(item[listKey] ?? []).map((listItem) => listItem.score),
        ...(item.reviews ?? []).map((review) => review.score),
    ].filter((score): score is number => typeof score === "number");

    if (scores.length === 0) {
        return null;
    }

    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function compareTitle(left: ComputedSortItem, right: ComputedSortItem) {
    return (left.titleUa || left.titleRomaji).localeCompare(right.titleUa || right.titleRomaji, "uk");
}

function shuffleItems<T>(items: T[]) {
    const nextItems = [...items];

    for (let index = nextItems.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [nextItems[index], nextItems[randomIndex]] = [nextItems[randomIndex], nextItems[index]];
    }

    return nextItems;
}

function sortByComputedValue<T extends ComputedSortItem>(
    items: T[],
    sort: string,
    listKey: "userAnimeLists" | "userMangaLists"
) {
    if (sort === "random") {
        return shuffleItems(items);
    }

    if (sort !== "rating-desc") {
        return items;
    }

    return [...items].sort((left, right) => {
        const leftScore = getAverageCatalogScore(left, listKey);
        const rightScore = getAverageCatalogScore(right, listKey);

        if (leftScore !== rightScore) {
            return (rightScore ?? -1) - (leftScore ?? -1);
        }

        return compareTitle(left, right) || left.id - right.id;
    });
}

export function sortAnimeCatalogItems<T extends ComputedSortItem>(items: T[], sort: string) {
    return sortByComputedValue(items, sort, "userAnimeLists");
}

export function sortMangaCatalogItems<T extends ComputedSortItem>(items: T[], sort: string) {
    return sortByComputedValue(items, sort, "userMangaLists");
}

export function buildAnimeOrderBy(sort: string): AnimeOrderBy {
    switch (sort) {
        case "popularity-desc":
            return [
                {userAnimeLists: {_count: "desc"}},
                {dateRelease: "desc"},
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
        case "title-ua-asc":
        case "title-asc":
            return [
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
        case "id-asc":
            return {id: "asc"};
        case "rating-desc":
        case "random":
        case "date-desc":
        default:
            return [
                {dateRelease: "desc"},
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
    }
}

export function buildMangaOrderBy(sort: string): MangaOrderBy {
    switch (sort) {
        case "popularity-desc":
            return [
                {userMangaLists: {_count: "desc"}},
                {dateRelease: "desc"},
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
        case "title-ua-asc":
        case "title-asc":
            return [
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
        case "id-asc":
            return {id: "asc"};
        case "rating-desc":
        case "random":
        case "date-desc":
        default:
            return [
                {dateRelease: "desc"},
                {titleUa: "asc"},
                {titleRomaji: "asc"},
            ];
    }
}
