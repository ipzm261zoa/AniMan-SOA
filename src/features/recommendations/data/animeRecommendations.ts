import {prisma} from "@/lib/prisma";
import {buildAnimeWhere} from "@/lib/helpers/catalog";
import type {CatalogFilters} from "@/lib/helpers/catalog";
import {animeCardSelect} from "@/types/payloads";
import {
    ANIME_SCORE_WEIGHTS,
    CANDIDATE_LIMIT,
    getAnimeEpisodeBucket,
    getReleaseYearScore,
    isLongLengthBucket,
    isSecondaryAnimeKind,
} from "@/features/recommendations/data/recommendationWeights";
import type {RecommendationWeightMaps} from "@/features/recommendations/data/recommendationTypes";
import {getGenreAffinity} from "@/features/recommendations/data/genreAffinity";

const animeRecommendationSelect = {
    // Беремо тільки поля, потрібні для картки та розрахунку recommendationScore.
    ...animeCardSelect,
    studioId: true,
    staff: {
        select: {
            peopleId: true,
        },
    },
    genres: {
        select: {
            genreId: true,
            genre: {
                select: {
                    name: true,
                },
            },
        },
    },
    _count: {
        select: {
            userAnimeLists: true,
            reviews: true,
            comments: true,
        },
    },
};

function mergeWhere<T>(baseWhere: T | undefined, excludeWhere: T | undefined) {
    if (baseWhere && excludeWhere) {
        return {
            AND: [baseWhere, excludeWhere],
        };
    }

    return baseWhere ?? excludeWhere;
}

export async function getAnimeCandidates(excludedIds: number[], filters?: CatalogFilters) {
    const filtersWhere = filters ? buildAnimeWhere(filters) : undefined;
    const excludeWhere = excludedIds.length > 0 ? {id: {notIn: excludedIds}} : undefined;

    return prisma.anime.findMany({
        where: mergeWhere(filtersWhere, excludeWhere),
        orderBy: {updatedAt: "desc"},
        take: CANDIDATE_LIMIT,
        select: animeRecommendationSelect,
    });
}

export type AnimeCandidate = Awaited<ReturnType<typeof getAnimeCandidates>>[number];

function getPositiveWeight(map: Map<number | string, number>, key: number | string | null | undefined) {
    return Math.max(0, map.get(key ?? 0) ?? 0);
}

function getLongAnimePenalty(candidate: AnimeCandidate, weights: RecommendationWeightMaps) {
    // Довгі anime штрафуються лише тоді, коли користувач кидав довгі тайтли і не має позитивного досвіду з ними.
    const bucket = getAnimeEpisodeBucket(candidate.episodes);

    if (!isLongLengthBucket(bucket)) {
        return 0;
    }

    if (weights.droppedLongAnimeSignal <= 0 || weights.positiveLongAnimeSignal > 0) {
        return 0;
    }

    return Math.min(1.2, 0.4 + weights.droppedLongAnimeSignal * 0.25);
}

export function shouldBlockAnimeCandidate(candidate: AnimeCandidate, weights: RecommendationWeightMaps) {
    // OVA/Special без зв'язку з уже відомим користувачу тайтлом не просуваємо.
    return isSecondaryAnimeKind(candidate.kind) && !weights.positiveRelatedAnimeIds.has(candidate.id);
}

export function getAnimeContentScore(candidate: AnimeCandidate, weights: RecommendationWeightMaps, genreIdf: Map<number, number>, popularityScore = 0, qualityScore = 0) {
    // Контентний бал anime рахується з жанрів, типу, студії, довжини, зв'язків і слабкого бонусу за рік.
    // Жанри зважуються за рідкісністю (IDF): рідкісні збіги важать більше, широкі (Екшн) — менше.
    const genreScore = getGenreAffinity(
        candidate.genres.map((genreItem) => genreItem.genreId),
        weights.genreWeights,
        genreIdf,
    ) * ANIME_SCORE_WEIGHTS.genres;
    const kindScore = getPositiveWeight(weights.kindWeights, candidate.kind) * ANIME_SCORE_WEIGHTS.kind;
    const releaseStatusScore = getPositiveWeight(weights.releaseStatusWeights, candidate.status) * ANIME_SCORE_WEIGHTS.releaseYear;
    const studioScore = getPositiveWeight(weights.studioWeights, candidate.studioId) * ANIME_SCORE_WEIGHTS.studio;
    const lengthScore = getPositiveWeight(weights.animeLengthWeights, getAnimeEpisodeBucket(candidate.episodes)) * 0.05;
    const relationScore = weights.positiveRelatedAnimeIds.has(candidate.id) ? ANIME_SCORE_WEIGHTS.relation * 2 : 0;
    const releaseYearScore = getReleaseYearScore(candidate.dateRelease) * ANIME_SCORE_WEIGHTS.releaseYear;
    const popularityBonus = popularityScore * ANIME_SCORE_WEIGHTS.popularity;
    const qualityBonus = qualityScore * ANIME_SCORE_WEIGHTS.quality;
    const longPenalty = getLongAnimePenalty(candidate, weights);

    // Rating and list-status signals are already embedded into profile weights before candidate scoring.
    return genreScore
        + kindScore
        + releaseStatusScore
        + studioScore
        + lengthScore
        + relationScore
        + releaseYearScore
        + popularityBonus
        + qualityBonus
        - longPenalty;
}

export function getAnimeExtraReasons(candidate: AnimeCandidate, weights: RecommendationWeightMaps, popularityScore = 0, qualityScore = 0) {
    const reasons: string[] = [];
    const bucket = getAnimeEpisodeBucket(candidate.episodes);

    if (weights.positiveRelatedAnimeIds.has(candidate.id)) {
        reasons.push("пов'язано з тайтлом, який вже є у вашому списку");
    }

    if (isLongLengthBucket(bucket) && weights.droppedLongAnimeSignal > 0 && weights.positiveLongAnimeSignal <= 0) {
        reasons.push("довге аніме має нижчий пріоритет, бо ви часто кидали довгі тайтли");
    }

    if (isLongLengthBucket(bucket) && weights.positiveLongAnimeSignal > 0) {
        reasons.push("довжина аніме підходить, бо ви дивитесь або завершували довгі тайтли");
    }

    if (popularityScore >= 0.6) {
        reasons.push("помітна активність серед користувачів");
    }

    if (qualityScore >= 0.6) {
        reasons.push("висока середня оцінка спільноти");
    }

    return reasons;
}
