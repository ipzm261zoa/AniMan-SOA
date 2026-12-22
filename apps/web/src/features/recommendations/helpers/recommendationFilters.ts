import {
    DEFAULT_RECOMMENDATION_SETTINGS,
    type RecommendationPreferenceChoice,
    type RecommendationSettings,
} from "@animan/contracts";
import {normalizeGenreIds} from "@/features/recommendations/helpers/genreIds";
import {parseCatalogFilters} from "@/lib/helpers/catalog";
import type {CatalogFilters, CatalogSearchParams} from "@/lib/helpers/catalog";

export type RecommendationFilters = CatalogFilters;
export type RecommendationSearchParams = CatalogSearchParams;

function getParam(searchParams: RecommendationSearchParams, key: string) {
    const value = searchParams[key];

    return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function clampNumber(value: number, min: number, max: number, fallback: number) {
    if (!Number.isFinite(value)) {
        return fallback;
    }

    return Math.min(max, Math.max(min, value));
}

function getNumberParam(searchParams: RecommendationSearchParams, key: string, fallback: number) {
    const value = getParam(searchParams, key);

    if (value.trim() === "") {
        return fallback;
    }

    return Number(value);
}

function getArrayParam(searchParams: RecommendationSearchParams, key: string): string[] {
    const value = searchParams[key];

    if (Array.isArray(value)) {
        return value;
    }

    return typeof value === "string" && value !== "" ? [value] : [];
}

function getChoiceParam(searchParams: RecommendationSearchParams, key: string): RecommendationPreferenceChoice {
    const value = getParam(searchParams, key);

    return value === "prefer" || value === "avoid" ? value : "neutral";
}

export function parseRecommendationFilters(searchParams: RecommendationSearchParams): RecommendationFilters {
    return parseCatalogFilters(searchParams);
}

export function parseRecommendationSettings(searchParams: RecommendationSearchParams): RecommendationSettings {
    const rawSort = getParam(searchParams, "recSort");
    const rawMethod = getParam(searchParams, "method");
    const sort = (
        rawSort === "content-desc" ||
        rawSort === "collaborative-desc" ||
        rawSort === "date-desc" ||
        rawSort === "score-desc"
    )
        ? rawSort
        : DEFAULT_RECOMMENDATION_SETTINGS.sort;
    const method = (
        rawMethod === "content" ||
        rawMethod === "collaborative" ||
        rawMethod === "hybrid"
    )
        ? rawMethod
        : DEFAULT_RECOMMENDATION_SETTINGS.method;

    const boostGenreIds = normalizeGenreIds(getArrayParam(searchParams, "boostGenre"));
    const boostSet = new Set(boostGenreIds);
    const muteGenreIds = normalizeGenreIds(getArrayParam(searchParams, "muteGenre")).filter((id) => !boostSet.has(id));

    return {
        method,
        contentWeight: clampNumber(
            getNumberParam(searchParams, "contentWeight", DEFAULT_RECOMMENDATION_SETTINGS.contentWeight),
            0,
            100,
            DEFAULT_RECOMMENDATION_SETTINGS.contentWeight,
        ),
        collaborativeWeight: clampNumber(
            getNumberParam(searchParams, "collaborativeWeight", DEFAULT_RECOMMENDATION_SETTINGS.collaborativeWeight),
            0,
            100,
            DEFAULT_RECOMMENDATION_SETTINGS.collaborativeWeight,
        ),
        minScore: clampNumber(
            getNumberParam(searchParams, "minScore", DEFAULT_RECOMMENDATION_SETTINGS.minScore),
            0,
            100,
            DEFAULT_RECOMMENDATION_SETTINGS.minScore,
        ),
        sort,
        boostGenreIds,
        muteGenreIds,
        novelty: getChoiceParam(searchParams, "novelty"),
        popularityPref: getChoiceParam(searchParams, "popularityPref"),
    };
}
