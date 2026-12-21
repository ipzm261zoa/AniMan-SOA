import {
    ANIME_DURATION_RANGE_OPTIONS,
    ANIME_EPISODE_RANGE_OPTIONS,
    YEAR_RANGE_OPTIONS,
} from "@/lib/helpers/catalog";
import type {CatalogRangeOption} from "@/lib/helpers/catalog";

export type UserMediaListSearchParams = Record<string, string | string[] | undefined>;

export type UserMediaListFilters = {
    listStatuses: string[];
    mediaStatuses: string[];
    kinds: string[];
    ratings: string[];
    genreIds: number[];
    studioIds: number[];
    publisherIds: number[];
    yearRanges: string[];
    episodeRanges: string[];
    durationRanges: string[];
    sort: string;
};

type Range = {
    min?: number;
    max?: number;
};

type AnimeFilterItem = {
    status: string;
    episodes: number;
    score: number | null;
    updatedAt: Date;
    anime: {
        titleUa: string | null;
        titleRomaji: string;
        titleEn: string | null;
        status: string;
        kind: string;
        episodes: number | null;
        duration: number | null;
        rating: string | null;
        dateRelease: Date | null;
        genres: {genreId: number}[];
        studios: {id: number} | null;
    };
};

type MangaFilterItem = {
    status: string;
    chapters: number;
    score: number | null;
    updatedAt: Date;
    manga: {
        titleUa: string | null;
        titleRomaji: string;
        titleEn: string | null;
        status: string;
        kind: string;
        dateRelease: Date | null;
        genres: {genreId: number}[];
        publishers: {id: number} | null;
    };
};

function getParam(searchParams: UserMediaListSearchParams, key: string) {
    const value = searchParams[key];

    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function getParams(searchParams: UserMediaListSearchParams, key: string) {
    const value = searchParams[key];
    const values = Array.isArray(value) ? value : value ? [value] : [];

    return values.map((item) => item.trim()).filter(Boolean);
}

function getNumberParams(searchParams: UserMediaListSearchParams, key: string) {
    return getParams(searchParams, key)
        .map(Number)
        .filter((value) => Number.isInteger(value) && value > 0);
}

export const LIST_INITIAL_TAKE = 100;
export const LIST_LOAD_MORE_STEP = 200;

// Серверна пагінація по статус-групах: кожна група має свій ?take{index}= (за замовчуванням 100).
export function parseGroupTakes(searchParams: UserMediaListSearchParams, groupCount: number): number[] {
    return Array.from({length: groupCount}, (_, index) => {
        const raw = searchParams[`take${index}`];
        const value = Array.isArray(raw) ? raw[0] : raw;
        const parsed = Number(value);

        return Number.isInteger(parsed) && parsed > 0 ? parsed : LIST_INITIAL_TAKE;
    });
}

export function buildGroupTakeHref(
    basePath: string,
    searchParams: UserMediaListSearchParams,
    groupIndex: number,
    nextTake: number,
): string {
    const params = new URLSearchParams();
    const takeKey = `take${groupIndex}`;

    for (const [key, value] of Object.entries(searchParams)) {
        if (key === takeKey) {
            continue;
        }

        if (Array.isArray(value)) {
            for (const entry of value) {
                if (entry) {
                    params.append(key, entry);
                }
            }
        } else if (value) {
            params.set(key, value);
        }
    }

    params.set(takeKey, String(nextTake));

    const query = params.toString();

    return query ? `${basePath}?${query}` : basePath;
}

export function parseUserMediaListFilters(searchParams: UserMediaListSearchParams): UserMediaListFilters {
    return {
        listStatuses: getParams(searchParams, "listStatus"),
        mediaStatuses: getParams(searchParams, "mediaStatus"),
        kinds: getParams(searchParams, "kind"),
        ratings: getParams(searchParams, "rating"),
        genreIds: getNumberParams(searchParams, "genreId"),
        studioIds: getNumberParams(searchParams, "studioId"),
        publisherIds: getNumberParams(searchParams, "publisherId"),
        yearRanges: getParams(searchParams, "year"),
        episodeRanges: getParams(searchParams, "episodes"),
        durationRanges: getParams(searchParams, "duration"),
        sort: getParam(searchParams, "sort").trim(),
    };
}

function getYearRange(value: string): Range | null {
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

function getEpisodeRange(value: string): Range | null {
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

function getDurationRange(value: string): Range | null {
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

function matchesRange(value: number | null | undefined, selected: string[], getRange: (value: string) => Range | null) {
    if (selected.length === 0) {
        return true;
    }

    if (!value) {
        return false;
    }

    return selected.some((selectedValue) => {
        const range = getRange(selectedValue);

        if (!range) {
            return false;
        }

        return (!range.min || value >= range.min) && (!range.max || value <= range.max);
    });
}

function matchesYear(date: Date | null, selected: string[]) {
    if (selected.length === 0) {
        return true;
    }

    if (!date) {
        return false;
    }

    return matchesRange(date.getFullYear(), selected, getYearRange);
}

function matchesOneOf(value: string | null | undefined, selected: string[]) {
    return selected.length === 0 || Boolean(value && selected.includes(value));
}

function matchesGenre(genreIds: {genreId: number}[], selected: number[]) {
    return selected.length === 0 || genreIds.some((genre) => selected.includes(genre.genreId));
}

function matchesNumber(value: number | null | undefined, selected: number[]) {
    return selected.length === 0 || (typeof value === "number" && selected.includes(value));
}

function getTitle(value: {titleUa: string | null; titleRomaji: string}) {
    return value.titleUa || value.titleRomaji;
}

export function filterUserAnimeList<T extends AnimeFilterItem>(items: T[], filters: UserMediaListFilters) {
    return items.filter((item) => (
        matchesOneOf(item.status, filters.listStatuses)
        && matchesOneOf(item.anime.status, filters.mediaStatuses)
        && matchesOneOf(item.anime.kind, filters.kinds)
        && matchesOneOf(item.anime.rating, filters.ratings)
        && matchesGenre(item.anime.genres, filters.genreIds)
        && matchesNumber(item.anime.studios?.id, filters.studioIds)
        && matchesYear(item.anime.dateRelease, filters.yearRanges)
        && matchesRange(item.anime.episodes, filters.episodeRanges, getEpisodeRange)
        && matchesRange(item.anime.duration, filters.durationRanges, getDurationRange)
    ));
}

export function filterUserMangaList<T extends MangaFilterItem>(items: T[], filters: UserMediaListFilters) {
    return items.filter((item) => (
        matchesOneOf(item.status, filters.listStatuses)
        && matchesOneOf(item.manga.status, filters.mediaStatuses)
        && matchesOneOf(item.manga.kind, filters.kinds)
        && matchesGenre(item.manga.genres, filters.genreIds)
        && matchesNumber(item.manga.publishers?.id, filters.publisherIds)
        && matchesYear(item.manga.dateRelease, filters.yearRanges)
    ));
}

export function sortUserAnimeList<T extends AnimeFilterItem>(items: T[], sort: string) {
    return [...items].sort((left, right) => {
        switch (sort) {
            case "title-asc":
                return getTitle(left.anime).localeCompare(getTitle(right.anime), "uk");
            case "score-desc":
                return (right.score ?? 0) - (left.score ?? 0);
            case "year-desc":
                return (right.anime.dateRelease?.getTime() ?? 0) - (left.anime.dateRelease?.getTime() ?? 0);
            case "progress-desc":
                return right.episodes - left.episodes;
            case "updated-desc":
            default:
                return right.updatedAt.getTime() - left.updatedAt.getTime();
        }
    });
}

export function sortUserMangaList<T extends MangaFilterItem>(items: T[], sort: string) {
    return [...items].sort((left, right) => {
        switch (sort) {
            case "title-asc":
                return getTitle(left.manga).localeCompare(getTitle(right.manga), "uk");
            case "score-desc":
                return (right.score ?? 0) - (left.score ?? 0);
            case "year-desc":
                return (right.manga.dateRelease?.getTime() ?? 0) - (left.manga.dateRelease?.getTime() ?? 0);
            case "progress-desc":
                return right.chapters - left.chapters;
            case "updated-desc":
            default:
                return right.updatedAt.getTime() - left.updatedAt.getTime();
        }
    });
}

export {ANIME_DURATION_RANGE_OPTIONS, ANIME_EPISODE_RANGE_OPTIONS, YEAR_RANGE_OPTIONS};

export type UserMediaListFilterOption = CatalogRangeOption;
