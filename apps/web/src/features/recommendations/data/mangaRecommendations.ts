import {prisma} from "@/lib/prisma";
import {buildMangaWhere} from "@/lib/helpers/catalog";
import type {CatalogFilters} from "@/lib/helpers/catalog";
import {mangaCardSelect} from "@/types/payloads";
import {
    CANDIDATE_LIMIT,
    getMangaLengthBucket,
    isLongLengthBucket,
    MANGA_SCORE_WEIGHTS,
} from "@/features/recommendations/data/recommendationWeights";
import type {RecommendationWeightMaps} from "@/features/recommendations/data/recommendationTypes";
import {getGenreAffinity} from "@/features/recommendations/data/genreAffinity";

const mangaRecommendationSelect = {
    // Беремо тільки поля, потрібні для картки та розрахунку recommendationScore.
    ...mangaCardSelect,
    publisherId: true,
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
            userMangaLists: true,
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

export async function getMangaCandidates(excludedIds: number[], filters?: CatalogFilters) {
    const filtersWhere = filters ? buildMangaWhere(filters) : undefined;
    const excludeWhere = excludedIds.length > 0 ? {id: {notIn: excludedIds}} : undefined;

    return prisma.manga.findMany({
        where: mergeWhere(filtersWhere, excludeWhere),
        orderBy: {updatedAt: "desc"},
        take: CANDIDATE_LIMIT,
        select: mangaRecommendationSelect,
    });
}

export type MangaCandidate = Awaited<ReturnType<typeof getMangaCandidates>>[number];

function getPositiveWeight(map: Map<number | string, number>, key: number | string | null | undefined) {
    return Math.max(0, map.get(key ?? 0) ?? 0);
}

function getLongMangaPenalty(candidate: MangaCandidate, weights: RecommendationWeightMaps) {
    // Довга manga штрафується лише тоді, коли користувач часто кидав довгі manga і не має позитивного досвіду з ними.
    const bucket = getMangaLengthBucket(candidate.chapters, candidate.volumes);

    if (!isLongLengthBucket(bucket)) {
        return 0;
    }

    if (weights.droppedLongMangaSignal <= 0 || weights.positiveLongMangaSignal > 0) {
        return 0;
    }

    return Math.min(1.2, 0.4 + weights.droppedLongMangaSignal * 0.25);
}

export function getMangaContentScore(candidate: MangaCandidate, weights: RecommendationWeightMaps, genreIdf: Map<number, number>, popularityScore = 0, qualityScore = 0) {
    // Контентний бал manga рахується з жанрів, людей, довжини, статусу публікації, зв'язків і видавництва.
    // Жанри зважуються за рідкісністю (IDF): рідкісні збіги важать більше, широкі (Екшн) — менше.
    const genreScore = getGenreAffinity(
        candidate.genres.map((genreItem) => genreItem.genreId),
        weights.genreWeights,
        genreIdf,
    ) * MANGA_SCORE_WEIGHTS.genres;
    const peopleScore = candidate.staff.reduce(
        (sum, person) => sum + getPositiveWeight(weights.peopleWeights, person.peopleId),
        0,
    ) * MANGA_SCORE_WEIGHTS.people;
    const lengthScore = getPositiveWeight(
        weights.mangaLengthWeights,
        getMangaLengthBucket(candidate.chapters, candidate.volumes),
    ) * MANGA_SCORE_WEIGHTS.length;
    const publicationStatusScore = getPositiveWeight(weights.releaseStatusWeights, candidate.status) * MANGA_SCORE_WEIGHTS.publicationStatus;
    const relationScore = weights.positiveRelatedMangaIds.has(candidate.id) ? MANGA_SCORE_WEIGHTS.relation * 2 : 0;
    const publisherScore = getPositiveWeight(weights.publisherWeights, candidate.publisherId) * MANGA_SCORE_WEIGHTS.publisher;
    const popularityBonus = popularityScore * MANGA_SCORE_WEIGHTS.popularity;
    const qualityBonus = qualityScore * MANGA_SCORE_WEIGHTS.quality;
    const longPenalty = getLongMangaPenalty(candidate, weights);

    // Rating and list-status signals are already embedded into profile weights before candidate scoring.
    return genreScore
        + peopleScore
        + lengthScore
        + publicationStatusScore
        + relationScore
        + publisherScore
        + popularityBonus
        + qualityBonus
        - longPenalty;
}

export function getMangaExtraReasons(candidate: MangaCandidate, weights: RecommendationWeightMaps, popularityScore = 0, qualityScore = 0) {
    const reasons: string[] = [];
    const bucket = getMangaLengthBucket(candidate.chapters, candidate.volumes);

    if (weights.positiveRelatedMangaIds.has(candidate.id)) {
        reasons.push("пов'язано з мангою або аніме, які вже є у вашому списку");
    }

    if (isLongLengthBucket(bucket) && weights.droppedLongMangaSignal > 0 && weights.positiveLongMangaSignal <= 0) {
        reasons.push("довга манга має нижчий пріоритет, бо ви часто кидали довгі тайтли");
    }

    if (isLongLengthBucket(bucket) && weights.positiveLongMangaSignal > 0) {
        reasons.push("довжина манги підходить, бо ви читаєте або завершували довгі тайтли");
    }

    if (popularityScore >= 0.6) {
        reasons.push("помітна активність серед користувачів");
    }

    if (qualityScore >= 0.6) {
        reasons.push("висока середня оцінка спільноти");
    }

    return reasons;
}
