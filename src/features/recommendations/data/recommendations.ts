import {prisma} from "@/lib/prisma";
import type {CatalogFilters} from "@/lib/helpers/catalog";
import {
    getAnimeCandidates,
    getAnimeContentScore,
    getAnimeExtraReasons,
    shouldBlockAnimeCandidate,
} from "@/features/recommendations/data/animeRecommendations";
import {
    getMangaCandidates,
    getMangaContentScore,
    getMangaExtraReasons,
} from "@/features/recommendations/data/mangaRecommendations";
import {getTopReasons} from "@/features/recommendations/data/recommendationReasons";
import type {
    RecommendationItem,
    RecommendationRails,
    RecommendationResult,
    RecommendationSettings,
} from "@/features/recommendations/data/recommendationTypes";
import {
    DEFAULT_RECOMMENDATION_SETTINGS,
    getListWeight,
    getReviewWeight,
    isDroppedListStatus,
    isPlannedListStatus,
    RECOMMENDATION_LIMIT,
    SIMILAR_USER_LIMIT,
} from "@/features/recommendations/data/recommendationWeights";
import {
    getImplicitListWeight,
    getProgressRatio,
} from "@/features/recommendations/data/implicitSignals";
import {getAdaptiveBlend} from "@/features/recommendations/data/hybridBlend";
import {applyColdStartSeeds, hasColdStartSeeds, type ColdStartSeeds} from "@/features/recommendations/data/coldStart";
import {
    filterExcludedGenres,
    getLearnedNegativeGenreIds,
    getLearnedNegativePenalty,
    isExclusionThinResult,
} from "@/features/recommendations/data/recommendationExclusions";
import {mmrRerank} from "@/features/recommendations/data/mmrRerank";
import {getGenreIdf} from "@/features/recommendations/data/genreAffinity";
import {selectHiddenGems} from "@/features/recommendations/data/hiddenGems";
import {getCurrentSeason, selectSeasonalCandidates} from "@/features/recommendations/data/season";
import {getAdaptationSuggestions} from "@/features/recommendations/data/crossMediaAdaptations";
import {
    addAnimeLengthSignal,
    addMediaFeature,
    addMangaLengthSignal,
    addWeight,
    createRecommendationWeightMaps,
    getDroppedRelationExclusions,
    getMissingPrerequisiteExclusions,
    getMediaKey,
    getRelatedMediaSignals,
} from "@/features/recommendations/data/userPreferenceProfile";
import {
    createPopularityContext,
    getPopularityScore,
    type PopularityStats,
} from "@/features/recommendations/data/popularityScore";
import {
    getQualityScore,
    type QualityStats,
} from "@/features/recommendations/data/qualityScore";
import {
    getRecommendationFeedbackWeight,
    isRecommendationFeedbackAction,
    shouldExcludeRecommendationFeedback,
} from "@/features/recommendations/helpers/recommendationFeedback";
import {
    addCollaborativeScore,
    createCollaborativeScoreAccumulator,
    finalizeCollaborativeScores,
    getPositiveMediaVector,
    getWeightedSimilarityDetails,
} from "@/features/recommendations/data/collaborativeSimilarity";
import {
    blendChannels,
    getHybridScoreScale,
    normalizeChannelScore,
    type HybridScoreScale,
} from "@/features/recommendations/data/hybridScore";
import {getPreferenceAdjustment} from "@/features/recommendations/data/recommendationPreferences";

export {
    CANDIDATE_LIMIT,
    DEFAULT_RECOMMENDATION_SETTINGS,
    RECOMMENDATION_LIMIT,
} from "@/features/recommendations/data/recommendationWeights";
export type {
    RecommendationItem,
    RecommendationResult,
    RecommendationSettings,
    RecommendationStatsData,
} from "@/features/recommendations/data/recommendationTypes";

type ReviewReactionMediaRow = {
    reviewId: number;
    animeId: number | null;
    mangaId: number | null;
    score: number | null;
};

async function getFavoriteCountMap(targetType: "ANIME" | "MANGA", targetIds: number[]) {
    if (targetIds.length === 0) {
        return new Map<number, number>();
    }

    const rows = await prisma.favorite.groupBy({
        by: ["targetId"],
        _count: {targetId: true},
        where: {
            targetType,
            targetId: {in: targetIds},
        },
    });

    return new Map(rows.map((row) => [row.targetId, row._count.targetId]));
}

async function getAnimeQualityStatsMap(animeIds: number[]) {
    if (animeIds.length === 0) {
        return new Map<number, QualityStats>();
    }

    const [listRows, reviewRows] = await Promise.all([
        prisma.userAnimeList.groupBy({
            by: ["animeId"],
            _avg: {score: true},
            _count: {score: true},
            where: {
                animeId: {in: animeIds},
                score: {not: null},
            },
        }),
        prisma.review.groupBy({
            by: ["animeId"],
            _avg: {score: true},
            _count: {score: true},
            where: {
                animeId: {in: animeIds},
                score: {not: null},
            },
        }),
    ]);
    const statsById = new Map<number, {scoreSum: number; ratingCount: number}>();

    for (const row of listRows) {
        if (typeof row._avg.score !== "number" || row._count.score <= 0) {
            continue;
        }

        statsById.set(row.animeId, {
            scoreSum: row._avg.score * row._count.score,
            ratingCount: row._count.score,
        });
    }

    for (const row of reviewRows) {
        if (!row.animeId || typeof row._avg.score !== "number" || row._count.score <= 0) {
            continue;
        }

        const current = statsById.get(row.animeId) ?? {scoreSum: 0, ratingCount: 0};

        statsById.set(row.animeId, {
            scoreSum: current.scoreSum + row._avg.score * row._count.score,
            ratingCount: current.ratingCount + row._count.score,
        });
    }

    return new Map([...statsById].map(([animeId, stats]) => [
        animeId,
        {
            averageRating: stats.scoreSum / stats.ratingCount,
            ratingCount: stats.ratingCount,
        },
    ]));
}

async function getMangaQualityStatsMap(mangaIds: number[]) {
    if (mangaIds.length === 0) {
        return new Map<number, QualityStats>();
    }

    const [listRows, reviewRows] = await Promise.all([
        prisma.userMangaList.groupBy({
            by: ["mangaId"],
            _avg: {score: true},
            _count: {score: true},
            where: {
                mangaId: {in: mangaIds},
                score: {not: null},
            },
        }),
        prisma.review.groupBy({
            by: ["mangaId"],
            _avg: {score: true},
            _count: {score: true},
            where: {
                mangaId: {in: mangaIds},
                score: {not: null},
            },
        }),
    ]);
    const statsById = new Map<number, {scoreSum: number; ratingCount: number}>();

    for (const row of listRows) {
        if (typeof row._avg.score !== "number" || row._count.score <= 0) {
            continue;
        }

        statsById.set(row.mangaId, {
            scoreSum: row._avg.score * row._count.score,
            ratingCount: row._count.score,
        });
    }

    for (const row of reviewRows) {
        if (!row.mangaId || typeof row._avg.score !== "number" || row._count.score <= 0) {
            continue;
        }

        const current = statsById.get(row.mangaId) ?? {scoreSum: 0, ratingCount: 0};

        statsById.set(row.mangaId, {
            scoreSum: current.scoreSum + row._avg.score * row._count.score,
            ratingCount: current.ratingCount + row._count.score,
        });
    }

    return new Map([...statsById].map(([mangaId, stats]) => [
        mangaId,
        {
            averageRating: stats.scoreSum / stats.ratingCount,
            ratingCount: stats.ratingCount,
        },
    ]));
}

function getFinalScore(
    contentScore: number,
    collaborativeScore: number,
    settings: RecommendationSettings,
    blend: {contentWeight: number; collaborativeWeight: number},
    scale: HybridScoreScale,
    contentFallback: boolean,
) {
    // Фінальний бал залежить від вибраного методу: content, collaborative або hybrid.
    if (settings.method === "content") {
        return contentScore;
    }

    if (settings.method === "collaborative") {
        return collaborativeScore;
    }

    // Нормалізуємо обидва канали в [0,1], тоді мішаємо адаптивними вагами.
    // blendChannels: якщо collaborative-сигналу немає — ранжуємо за контентом (не топимо сильний контент малою вагою).
    const normalizedContent = normalizeChannelScore(contentScore, scale.maxContentScore);
    const normalizedCollaborative = normalizeChannelScore(collaborativeScore, scale.maxCollaborativeScore);

    return blendChannels(normalizedContent, normalizedCollaborative, blend.contentWeight, blend.collaborativeWeight, contentFallback);
}

function compareRecommendations(left: RecommendationItem, right: RecommendationItem, settings: RecommendationSettings) {
    switch (settings.sort) {
        case "content-desc":
            return right.contentScore - left.contentScore;
        case "collaborative-desc":
            return right.collaborativeScore - left.collaborativeScore;
        case "date-desc":
            return Number(right.item.dateRelease ?? 0) - Number(left.item.dateRelease ?? 0);
        case "score-desc":
        default:
            return right.score - left.score;
    }
}

function shouldKeepRecommendation(item: RecommendationItem, settings: RecommendationSettings) {
    if (settings.method === "collaborative") {
        return item.collaborativeScore > 0;
    }

    return item.score > 0;
}

function toPercent(value: number, maxValue: number) {
    if (value <= 0 || maxValue <= 0) {
        return 0;
    }

    return Math.max(1, Math.min(100, Math.round((value / maxValue) * 100)));
}

function normalizeRecommendationScores(items: RecommendationItem[]) {
    // Відсотки нормалізуються відносно найкращого результату в поточній видачі.
    const maxScore = Math.max(0, ...items.map((item) => item.score));
    const maxContentScore = Math.max(0, ...items.map((item) => item.contentScore));
    const maxCollaborativeScore = Math.max(0, ...items.map((item) => item.collaborativeScore));

    return items.map((item) => ({
        ...item,
        scorePercent: toPercent(item.score, maxScore),
        contentScorePercent: toPercent(item.contentScore, maxContentScore),
        collaborativeScorePercent: toPercent(item.collaborativeScore, maxCollaborativeScore),
    }));
}

function getPositiveMediaIds(vector: Map<string, number>, type: "anime" | "manga") {
    const prefix = `${type}:`;
    const ids: number[] = [];

    for (const key of vector.keys()) {
        if (!key.startsWith(prefix)) {
            continue;
        }

        const id = Number(key.slice(prefix.length));

        if (Number.isInteger(id)) {
            ids.push(id);
        }
    }

    return ids;
}

export async function getUserRecommendations(
    userId: string,
    options: {
        animeFilters?: CatalogFilters;
        mangaFilters?: CatalogFilters;
        settings?: RecommendationSettings;
        hiddenAnimeIds?: number[];
        hiddenMangaIds?: number[];
        coldStart?: ColdStartSeeds;
        excludedGenreIds?: number[];
        includeRails?: boolean;
    } = {},
): Promise<RecommendationResult> {
    const settings = options.settings ?? DEFAULT_RECOMMENDATION_SETTINGS;
    const hiddenAnimeIds = new Set(options.hiddenAnimeIds ?? []);
    const hiddenMangaIds = new Set(options.hiddenMangaIds ?? []);
    // Спочатку збираємо всі користувацькі сигнали: списки, відгуки, улюблене, реакції та зв'язки тайтлів.
    const [
        rawAnimeList,
        rawMangaList,
        rawReviews,
        rawFavoriteMedia,
        rawFavoritePeople,
        rawFeedback,
        mediaRelations,
        rawExclusions,
    ] = await Promise.all([
        prisma.userAnimeList.findMany({
            where: {userId},
            select: {
                animeId: true,
                status: true,
                score: true,
                episodes: true,
                anime: {
                    select: {
                        kind: true,
                        episodes: true,
                        status: true,
                        studioId: true,
                        genres: {select: {genreId: true}},
                        staff: {select: {peopleId: true}},
                    },
                },
            },
        }),
        prisma.userMangaList.findMany({
            where: {userId},
            select: {
                mangaId: true,
                status: true,
                score: true,
                chapters: true,
                volumes: true,
                manga: {
                    select: {
                        kind: true,
                        chapters: true,
                        volumes: true,
                        status: true,
                        publisherId: true,
                        genres: {select: {genreId: true}},
                        staff: {select: {peopleId: true}},
                    },
                },
            },
        }),
        prisma.review.findMany({
            where: {userId},
            select: {
                animeId: true,
                mangaId: true,
                score: true,
                anime: {
                    select: {
                        kind: true,
                        episodes: true,
                        status: true,
                        studioId: true,
                        genres: {select: {genreId: true}},
                        staff: {select: {peopleId: true}},
                    },
                },
                manga: {
                    select: {
                        kind: true,
                        chapters: true,
                        volumes: true,
                        status: true,
                        publisherId: true,
                        genres: {select: {genreId: true}},
                        staff: {select: {peopleId: true}},
                    },
                },
            },
        }),
        prisma.favorite.findMany({
            where: {
                userId,
                targetType: {in: ["ANIME", "MANGA"]},
            },
            select: {
                targetType: true,
                targetId: true,
            },
        }),
        prisma.favorite.findMany({
            where: {
                userId,
                targetType: "PEOPLE",
            },
            select: {
                targetId: true,
            },
        }),
        prisma.recommendationFeedback.findMany({
            where: {
                userId,
                targetType: {in: ["ANIME", "MANGA"]},
            },
            select: {
                targetType: true,
                targetId: true,
                action: true,
            },
        }),
        prisma.mediaRelation.findMany({
            select: {
                fromAnimeId: true,
                fromMangaId: true,
                toAnimeId: true,
                toMangaId: true,
                relationType: true,
            },
        }),
        prisma.userContentExclusion.findMany({
            where: {userId, kind: "GENRE"},
            select: {refId: true},
        }),
    ]);
    const rawReviewReactionRows = await prisma.$queryRaw<ReviewReactionMediaRow[]>`
        SELECT
            r."id" AS "reviewId",
            r."animeId",
            r."mangaId",
            r."score"
        FROM "ReviewReaction" rr
        INNER JOIN "Review" r ON r."id" = rr."reviewId"
        WHERE rr."userId" = ${userId} AND rr."value" = 1
    `;
    // hiddenIds використовуються в offline evaluation, щоб тимчасово прибрати holdout-твори з профілю.
    const animeList = rawAnimeList.filter((item) => !hiddenAnimeIds.has(item.animeId));
    const mangaList = rawMangaList.filter((item) => !hiddenMangaIds.has(item.mangaId));
    const reviews = rawReviews.filter((review) => (
        !(review.animeId && hiddenAnimeIds.has(review.animeId))
        && !(review.mangaId && hiddenMangaIds.has(review.mangaId))
    ));
    const favoriteMedia = rawFavoriteMedia.filter((favorite) => (
        !(
            favorite.targetType === "ANIME"
            && hiddenAnimeIds.has(favorite.targetId)
        )
        && !(
            favorite.targetType === "MANGA"
            && hiddenMangaIds.has(favorite.targetId)
        )
    ));
    const recommendationFeedback = rawFeedback.filter((feedback) => (
        !(
            feedback.targetType === "ANIME"
            && hiddenAnimeIds.has(feedback.targetId)
        )
        && !(
            feedback.targetType === "MANGA"
            && hiddenMangaIds.has(feedback.targetId)
        )
    ));
    const activeRecommendationFeedback = recommendationFeedback.filter((feedback) => isRecommendationFeedbackAction(feedback.action));
    const feedbackSignals = activeRecommendationFeedback.filter((feedback) => feedback.action !== "HIDDEN");
    const feedbackByKey = new Map(
        activeRecommendationFeedback.map((feedback) => [
            getMediaKey(feedback.targetType === "ANIME" ? "anime" : "manga", feedback.targetId),
            feedback,
        ]),
    );
    const reviewReactionRows = rawReviewReactionRows.filter((reaction) => (
        !(reaction.animeId && hiddenAnimeIds.has(reaction.animeId))
        && !(reaction.mangaId && hiddenMangaIds.has(reaction.mangaId))
    ));
    const favoriteAnimeIds = favoriteMedia
        .filter((favorite) => favorite.targetType === "ANIME")
        .map((favorite) => favorite.targetId);
    const favoriteMangaIds = favoriteMedia
        .filter((favorite) => favorite.targetType === "MANGA")
        .map((favorite) => favorite.targetId);
    const feedbackAnimeIds = feedbackSignals
        .filter((feedback) => feedback.targetType === "ANIME")
        .map((feedback) => feedback.targetId);
    const feedbackMangaIds = feedbackSignals
        .filter((feedback) => feedback.targetType === "MANGA")
        .map((feedback) => feedback.targetId);
    const [favoriteAnimeItems, favoriteMangaItems, feedbackAnimeItems, feedbackMangaItems, reviewReactionReviews] = await Promise.all([
        favoriteAnimeIds.length > 0
            ? prisma.anime.findMany({
                where: {id: {in: favoriteAnimeIds}},
                select: {
                    id: true,
                    kind: true,
                    episodes: true,
                    status: true,
                    studioId: true,
                    genres: {select: {genreId: true}},
                    staff: {select: {peopleId: true}},
                },
            })
            : Promise.resolve([]),
        favoriteMangaIds.length > 0
            ? prisma.manga.findMany({
                where: {id: {in: favoriteMangaIds}},
                select: {
                    id: true,
                    kind: true,
                    chapters: true,
                    volumes: true,
                    status: true,
                    publisherId: true,
                    genres: {select: {genreId: true}},
                    staff: {select: {peopleId: true}},
                },
            })
            : Promise.resolve([]),
        feedbackAnimeIds.length > 0
            ? prisma.anime.findMany({
                where: {id: {in: feedbackAnimeIds}},
                select: {
                    id: true,
                    kind: true,
                    episodes: true,
                    status: true,
                    studioId: true,
                    genres: {select: {genreId: true}},
                    staff: {select: {peopleId: true}},
                },
            })
            : Promise.resolve([]),
        feedbackMangaIds.length > 0
            ? prisma.manga.findMany({
                where: {id: {in: feedbackMangaIds}},
                select: {
                    id: true,
                    kind: true,
                    chapters: true,
                    volumes: true,
                    status: true,
                    publisherId: true,
                    genres: {select: {genreId: true}},
                    staff: {select: {peopleId: true}},
                },
            })
            : Promise.resolve([]),
        reviewReactionRows.length > 0
            ? prisma.review.findMany({
                where: {id: {in: reviewReactionRows.map((reaction) => reaction.reviewId)}},
                select: {
                    animeId: true,
                    mangaId: true,
                    score: true,
                    anime: {
                        select: {
                            kind: true,
                            episodes: true,
                            status: true,
                            studioId: true,
                            genres: {select: {genreId: true}},
                            staff: {select: {peopleId: true}},
                        },
                    },
                    manga: {
                        select: {
                            kind: true,
                            chapters: true,
                            volumes: true,
                            status: true,
                            publisherId: true,
                            genres: {select: {genreId: true}},
                            staff: {select: {peopleId: true}},
                        },
                    },
                },
            })
            : Promise.resolve([]),
    ]);

    const userAnimeIds = animeList.map((item) => item.animeId);
    const userMangaIds = mangaList.map((item) => item.mangaId);
    const droppedAnimeIds = animeList
        .filter((item) => isDroppedListStatus(item.status))
        .map((item) => item.animeId);
    const droppedMangaIds = mangaList
        .filter((item) => isDroppedListStatus(item.status))
        .map((item) => item.mangaId);
    const knownAnimeIds = [
        ...userAnimeIds,
        ...reviews
            .filter((review) => review.animeId)
            .map((review) => review.animeId as number),
        ...favoriteAnimeIds,
        ...feedbackSignals
            .filter((feedback) => feedback.targetType === "ANIME" && feedback.action === "INTERESTED")
            .map((feedback) => feedback.targetId),
        ...reviewReactionRows
            .filter((reaction) => reaction.animeId)
            .map((reaction) => reaction.animeId as number),
    ];
    const knownMangaIds = [
        ...userMangaIds,
        ...reviews
            .filter((review) => review.mangaId)
            .map((review) => review.mangaId as number),
        ...favoriteMangaIds,
        ...feedbackSignals
            .filter((feedback) => feedback.targetType === "MANGA" && feedback.action === "INTERESTED")
            .map((feedback) => feedback.targetId),
        ...reviewReactionRows
            .filter((reaction) => reaction.mangaId)
            .map((reaction) => reaction.mangaId as number),
    ];
    const feedbackExcludedAnimeIds = activeRecommendationFeedback
        .filter((feedback) => feedback.targetType === "ANIME" && shouldExcludeRecommendationFeedback(feedback.action))
        .map((feedback) => feedback.targetId);
    const feedbackExcludedMangaIds = activeRecommendationFeedback
        .filter((feedback) => feedback.targetType === "MANGA" && shouldExcludeRecommendationFeedback(feedback.action))
        .map((feedback) => feedback.targetId);
    const droppedRelationExclusions = getDroppedRelationExclusions(mediaRelations, droppedAnimeIds, droppedMangaIds);
    const franchisePrerequisiteExclusions = getMissingPrerequisiteExclusions(mediaRelations, knownAnimeIds, knownMangaIds);
    // Уже переглянуті/прочитані/кинуті тайтли не рекомендуємо, але заплановані залишаємо у видачі.
    const excludedAnimeIds = [...new Set([
        ...animeList
            .filter((item) => !isPlannedListStatus(item.status))
            .map((item) => item.animeId),
        ...feedbackExcludedAnimeIds,
        ...droppedRelationExclusions.animeIds,
        ...franchisePrerequisiteExclusions.animeIds,
    ])];
    const excludedMangaIds = [...new Set([
        ...mangaList
            .filter((item) => !isPlannedListStatus(item.status))
            .map((item) => item.mangaId),
        ...feedbackExcludedMangaIds,
        ...droppedRelationExclusions.mangaIds,
        ...franchisePrerequisiteExclusions.mangaIds,
    ])];
    const hasEnoughData = (
        animeList.length
        + mangaList.length
        + reviews.length
        + favoriteMedia.length
        + rawFavoritePeople.length
        + feedbackSignals.length
        + reviewReactionRows.length
    ) > 0;

    if (!hasEnoughData && !hasColdStartSeeds(options.coldStart)) {
        return {
            anime: [],
            manga: [],
            stats: {
                animeListCount: 0,
                mangaListCount: 0,
                ratedCount: 0,
                reviewSignalCount: 0,
                favoriteSignalCount: 0,
                peopleFavoriteCount: 0,
                feedbackSignalCount: 0,
                similarUserCount: 0,
                droppedCount: 0,
                droppedRelatedExclusionCount: 0,
                franchisePrerequisiteExclusionCount: 0,
                excludedGenreCount: 0,
                exclusionThinResult: false,
                hasEnoughData: false,
            },
        };
    }

    const interactionCount = animeList.length
        + mangaList.length
        + reviews.length
        + favoriteMedia.length
        + feedbackSignals.length
        + reviewReactionRows.length;
    // Адаптивний блендинг застосовуємо лише для дефолтних (не перевизначених) hybrid-налаштувань.
    const defaultBlend = {contentWeight: settings.contentWeight, collaborativeWeight: settings.collaborativeWeight};
    const animeBlend = !options.settings && settings.method === "hybrid"
        ? getAdaptiveBlend(interactionCount, "anime")
        : defaultBlend;
    const mangaBlend = !options.settings && settings.method === "hybrid"
        ? getAdaptiveBlend(interactionCount, "manga")
        : defaultBlend;

    const userMediaWeights = new Map<string, number>();
    const weights = createRecommendationWeightMaps();
    const positiveAnimeIds = new Set<number>();
    const positiveMangaIds = new Set<number>();
    let ratedCount = 0;

    function trackPositiveMedia(type: "anime" | "manga", mediaId: number, weight: number) {
        // Позитивні тайтли потрібні для пошуку корисних зв'язків франшизи.
        if (weight <= 0) {
            return;
        }

        if (type === "anime") {
            positiveAnimeIds.add(mediaId);
        } else {
            positiveMangaIds.add(mediaId);
        }
    }

    for (const item of animeList) {
        const progressRatio = getProgressRatio(item.episodes, item.anime.episodes);
        const weight = getImplicitListWeight(item.status, item.score, progressRatio);

        if (item.score) {
            ratedCount += 1;
        }

        addAnimeLengthSignal(weights, item.status, item.anime.episodes);
        addMediaFeature({type: "anime", media: item.anime}, item.animeId, weight, userMediaWeights, weights);
        trackPositiveMedia("anime", item.animeId, weight);
    }

    for (const item of mangaList) {
        const progressRatio = getProgressRatio(item.chapters, item.manga.chapters)
            ?? getProgressRatio(item.volumes, item.manga.volumes);
        const weight = getImplicitListWeight(item.status, item.score, progressRatio);

        if (item.score) {
            ratedCount += 1;
        }

        addMangaLengthSignal(weights, item.status, item.manga.chapters, item.manga.volumes);
        addMediaFeature({type: "manga", media: item.manga}, item.mangaId, weight, userMediaWeights, weights);
        trackPositiveMedia("manga", item.mangaId, weight);
    }

    for (const review of reviews) {
        const weight = getReviewWeight(review.score);

        if (review.animeId && review.anime) {
            addMediaFeature({type: "anime", media: review.anime}, review.animeId, weight, userMediaWeights, weights);
            trackPositiveMedia("anime", review.animeId, weight);
        }

        if (review.mangaId && review.manga) {
            addMediaFeature({type: "manga", media: review.manga}, review.mangaId, weight, userMediaWeights, weights);
            trackPositiveMedia("manga", review.mangaId, weight);
        }
    }

    for (const favorite of favoriteMedia) {
        if (favorite.targetType === "ANIME") {
            const item = favoriteAnimeItems.find((listItem) => listItem.id === favorite.targetId);

            if (item && !hiddenAnimeIds.has(item.id)) {
                addMediaFeature({type: "anime", media: item}, item.id, 1.5, userMediaWeights, weights);
                trackPositiveMedia("anime", item.id, 1.5);
            }
        }

        if (favorite.targetType === "MANGA") {
            const item = favoriteMangaItems.find((listItem) => listItem.id === favorite.targetId);

            if (item && !hiddenMangaIds.has(item.id)) {
                addMediaFeature({type: "manga", media: item}, item.id, 1.5, userMediaWeights, weights);
                trackPositiveMedia("manga", item.id, 1.5);
            }
        }
    }

    for (const favorite of rawFavoritePeople) {
        addWeight(weights.peopleWeights, favorite.targetId, 1.4);
    }

    for (const feedback of feedbackSignals) {
        const weight = getRecommendationFeedbackWeight(feedback.action);

        if (feedback.targetType === "ANIME") {
            const item = feedbackAnimeItems.find((listItem) => listItem.id === feedback.targetId);

            if (item && !hiddenAnimeIds.has(item.id)) {
                addMediaFeature({type: "anime", media: item}, item.id, weight, userMediaWeights, weights);
                trackPositiveMedia("anime", item.id, weight);
            }
        }

        if (feedback.targetType === "MANGA") {
            const item = feedbackMangaItems.find((listItem) => listItem.id === feedback.targetId);

            if (item && !hiddenMangaIds.has(item.id)) {
                addMediaFeature({type: "manga", media: item}, item.id, weight, userMediaWeights, weights);
                trackPositiveMedia("manga", item.id, weight);
            }
        }
    }

    for (const review of reviewReactionReviews) {
        const weight = getReviewWeight(review.score) * 0.35;

        if (review.animeId && review.anime) {
            addMediaFeature({type: "anime", media: review.anime}, review.animeId, weight, userMediaWeights, weights);
            trackPositiveMedia("anime", review.animeId, weight);
        }

        if (review.mangaId && review.manga) {
            addMediaFeature({type: "manga", media: review.manga}, review.mangaId, weight, userMediaWeights, weights);
            trackPositiveMedia("manga", review.mangaId, weight);
        }
    }

    // Cold-start: засіваємо профіль з обраних жанрів, якщо немає сигналів поведінки.
    applyColdStartSeeds(weights, options.coldStart);

    const positiveRelationSignals = getRelatedMediaSignals(
        mediaRelations,
        [...positiveAnimeIds],
        [...positiveMangaIds],
    );
    // Пов'язані тайтли отримують невеликий бонус як продовження, адаптації або частини франшизи.
    weights.positiveRelatedAnimeIds = positiveRelationSignals.animeIds;
    weights.positiveRelatedMangaIds = positiveRelationSignals.mangaIds;

    const userPositiveMediaWeights = getPositiveMediaVector(userMediaWeights);
    const userPositiveAnimeIds = getPositiveMediaIds(userPositiveMediaWeights, "anime");
    const userPositiveMangaIds = getPositiveMediaIds(userPositiveMediaWeights, "manga");
    const [overlapAnime, overlapManga] = await Promise.all([
        userPositiveAnimeIds.length > 0
            ? prisma.userAnimeList.findMany({
                where: {
                    animeId: {in: userPositiveAnimeIds},
                    userId: {not: userId},
                },
                select: {
                    userId: true,
                    animeId: true,
                    status: true,
                    score: true,
                },
            })
            : Promise.resolve([]),
        userPositiveMangaIds.length > 0
            ? prisma.userMangaList.findMany({
                where: {
                    mangaId: {in: userPositiveMangaIds},
                    userId: {not: userId},
                },
                select: {
                    userId: true,
                    mangaId: true,
                    status: true,
                    score: true,
                },
            })
            : Promise.resolve([]),
    ]);

    const candidateSimilarUserIds = new Set<string>();

    function addCandidateSimilarUser(userId: string, mediaKey: string, status: string, score: number | null) {
        const userWeight = userPositiveMediaWeights.get(mediaKey) ?? 0;
        const otherWeight = Math.max(0, getListWeight(status, score));

        if (userWeight > 0 && otherWeight > 0) {
            candidateSimilarUserIds.add(userId);
        }
    }

    // Collaborative частина шукає користувачів зі схожими списками.
    for (const item of overlapAnime) {
        addCandidateSimilarUser(item.userId, getMediaKey("anime", item.animeId), item.status, item.score);
    }

    for (const item of overlapManga) {
        addCandidateSimilarUser(item.userId, getMediaKey("manga", item.mangaId), item.status, item.score);
    }

    const candidateSimilarUserIdList = [...candidateSimilarUserIds];
    const [similarAnimeRows, similarMangaRows] = await Promise.all([
        candidateSimilarUserIdList.length > 0
            ? prisma.userAnimeList.findMany({
                where: {
                    userId: {in: candidateSimilarUserIdList},
                },
                select: {
                    userId: true,
                    animeId: true,
                    status: true,
                    score: true,
                },
            })
            : Promise.resolve([]),
        candidateSimilarUserIdList.length > 0
            ? prisma.userMangaList.findMany({
                where: {
                    userId: {in: candidateSimilarUserIdList},
                },
                select: {
                    userId: true,
                    mangaId: true,
                    status: true,
                    score: true,
                },
            })
            : Promise.resolve([]),
    ]);
    const similarUserVectors = new Map<string, Map<string, number>>();

    function addSimilarUserVectorItem(userId: string, key: string, weight: number) {
        if (weight <= 0) {
            return;
        }

        const vector = similarUserVectors.get(userId) ?? new Map<string, number>();

        vector.set(key, (vector.get(key) ?? 0) + weight);
        similarUserVectors.set(userId, vector);
    }

    for (const item of similarAnimeRows) {
        addSimilarUserVectorItem(
            item.userId,
            getMediaKey("anime", item.animeId),
            Math.max(0, getListWeight(item.status, item.score)),
        );
    }

    for (const item of similarMangaRows) {
        addSimilarUserVectorItem(
            item.userId,
            getMediaKey("manga", item.mangaId),
            Math.max(0, getListWeight(item.status, item.score)),
        );
    }

    const similarUsers = new Map<string, number>();

    for (const [similarUserId, vector] of similarUserVectors) {
        const details = getWeightedSimilarityDetails(userPositiveMediaWeights, vector);

        if (details.similarity > 0) {
            similarUsers.set(similarUserId, details.similarity);
        }
    }

    const similarUserIds = [...similarUsers.entries()]
        .sort((left, right) => right[1] - left[1])
        .slice(0, SIMILAR_USER_LIMIT)
        .map(([similarUserId]) => similarUserId);
    const similarUserIdSet = new Set(similarUserIds);
    const excludedAnimeIdSet = new Set(excludedAnimeIds);
    const excludedMangaIdSet = new Set(excludedMangaIds);
    const collaborativeScoreAccumulator = createCollaborativeScoreAccumulator();

    for (const item of similarAnimeRows) {
        if (!similarUserIdSet.has(item.userId) || excludedAnimeIdSet.has(item.animeId)) {
            continue;
        }

        addCollaborativeScore(
            collaborativeScoreAccumulator,
            getMediaKey("anime", item.animeId),
            similarUsers.get(item.userId) ?? 0,
            Math.max(0, getListWeight(item.status, item.score)),
        );
    }

    for (const item of similarMangaRows) {
        if (!similarUserIdSet.has(item.userId) || excludedMangaIdSet.has(item.mangaId)) {
            continue;
        }

        addCollaborativeScore(
            collaborativeScoreAccumulator,
            getMediaKey("manga", item.mangaId),
            similarUsers.get(item.userId) ?? 0,
            Math.max(0, getListWeight(item.status, item.score)),
        );
    }

    const collaborativeScores = finalizeCollaborativeScores(collaborativeScoreAccumulator);

    const effectiveExcludedGenreIds = new Set<number>([
        ...rawExclusions.map((row) => row.refId),
        ...(options.excludedGenreIds ?? []),
    ]);
    const negativeGenreIds = getLearnedNegativeGenreIds(weights);
    const [animeCandidatesRaw, mangaCandidatesRaw] = await Promise.all([
        getAnimeCandidates(excludedAnimeIds, options.animeFilters),
        getMangaCandidates(excludedMangaIds, options.mangaFilters),
    ]);
    const animeCandidates = filterExcludedGenres(animeCandidatesRaw, effectiveExcludedGenreIds);
    const mangaCandidates = filterExcludedGenres(mangaCandidatesRaw, effectiveExcludedGenreIds);
    const [animeFavoriteCounts, mangaFavoriteCounts, animeQualityStats, mangaQualityStats] = await Promise.all([
        getFavoriteCountMap("ANIME", animeCandidates.map((candidate) => candidate.id)),
        getFavoriteCountMap("MANGA", mangaCandidates.map((candidate) => candidate.id)),
        getAnimeQualityStatsMap(animeCandidates.map((candidate) => candidate.id)),
        getMangaQualityStatsMap(mangaCandidates.map((candidate) => candidate.id)),
    ]);

    function getAnimePopularityStats(candidate: Awaited<ReturnType<typeof getAnimeCandidates>>[number]): PopularityStats {
        return {
            listCount: candidate._count.userAnimeLists,
            favoriteCount: animeFavoriteCounts.get(candidate.id) ?? 0,
            reviewCount: candidate._count.reviews,
            commentCount: candidate._count.comments,
        };
    }

    function getMangaPopularityStats(candidate: Awaited<ReturnType<typeof getMangaCandidates>>[number]): PopularityStats {
        return {
            listCount: candidate._count.userMangaLists,
            favoriteCount: mangaFavoriteCounts.get(candidate.id) ?? 0,
            reviewCount: candidate._count.reviews,
            commentCount: candidate._count.comments,
        };
    }

    function getAnimeQualityStats(candidate: Awaited<ReturnType<typeof getAnimeCandidates>>[number]): QualityStats {
        return animeQualityStats.get(candidate.id) ?? {
            averageRating: null,
            ratingCount: 0,
        };
    }

    function getMangaQualityStats(candidate: Awaited<ReturnType<typeof getMangaCandidates>>[number]): QualityStats {
        return mangaQualityStats.get(candidate.id) ?? {
            averageRating: null,
            ratingCount: 0,
        };
    }

    const animePopularityContext = createPopularityContext(animeCandidates.map(getAnimePopularityStats));
    const mangaPopularityContext = createPopularityContext(mangaCandidates.map(getMangaPopularityStats));

    // Жанровий IDF із пулу кандидатів: рідкісні жанри важать більше за широкі (Екшн є в половині каталогу) у content-скорі.
    const genreDocFrequency = new Map<number, number>();
    for (const candidate of [...animeCandidates, ...mangaCandidates]) {
        for (const genreItem of candidate.genres) {
            genreDocFrequency.set(genreItem.genreId, (genreDocFrequency.get(genreItem.genreId) ?? 0) + 1);
        }
    }
    const genreIdf = getGenreIdf(genreDocFrequency, animeCandidates.length + mangaCandidates.length);

    // Шкали нормалізації каналів рахуємо один раз до ранжування (потрібні всім викликам rankAnime/rankManga, зокрема рейлам).
    let animeScale: HybridScoreScale = {maxContentScore: 0, maxCollaborativeScore: 0};
    let mangaScale: HybridScoreScale = {maxContentScore: 0, maxCollaborativeScore: 0};

    function getAnimeRawChannels(candidate: Awaited<ReturnType<typeof getAnimeCandidates>>[number]) {
        const popularityScore = getPopularityScore(getAnimePopularityStats(candidate), animePopularityContext);
        const qualityScore = getQualityScore(getAnimeQualityStats(candidate));
        const preference = getPreferenceAdjustment(candidate, settings, popularityScore);
        const contentScore = getAnimeContentScore(candidate, weights, genreIdf, popularityScore, qualityScore)
            - getLearnedNegativePenalty(candidate, negativeGenreIds)
            + preference.delta;
        const collaborativeScore = collaborativeScores.get(getMediaKey("anime", candidate.id)) ?? 0;

        return {popularityScore, qualityScore, preference, contentScore, collaborativeScore};
    }

    function rankAnime(candidate: Awaited<ReturnType<typeof getAnimeCandidates>>[number]): RecommendationItem {
        // Для кожного кандидата рахуємо контентний бал, collaborative-бал і пояснення.
        const {popularityScore, qualityScore, preference, contentScore, collaborativeScore} = getAnimeRawChannels(candidate);
        // Аніме: контент — надійний сигнал, тож вмикаємо content-fallback (айтем без collaborative ранжуємо за контентом).
        const score = getFinalScore(contentScore, collaborativeScore, settings, animeBlend, animeScale, true);
        const feedbackAction = feedbackByKey.get(getMediaKey("anime", candidate.id))?.action ?? null;

        return {
            type: "anime",
            item: candidate,
            score,
            contentScore,
            collaborativeScore,
            scorePercent: 0,
            contentScorePercent: 0,
            collaborativeScorePercent: 0,
            feedbackAction,
            reasons: getTopReasons(
                candidate,
                weights,
                "anime",
                collaborativeScore,
                [...preference.reasons, ...getAnimeExtraReasons(candidate, weights, popularityScore, qualityScore)],
            ),
        };
    }

    function getMangaRawChannels(candidate: Awaited<ReturnType<typeof getMangaCandidates>>[number]) {
        const popularityScore = getPopularityScore(getMangaPopularityStats(candidate), mangaPopularityContext);
        const qualityScore = getQualityScore(getMangaQualityStats(candidate));
        const preference = getPreferenceAdjustment(candidate, settings, popularityScore);
        const contentScore = getMangaContentScore(candidate, weights, genreIdf, popularityScore, qualityScore)
            - getLearnedNegativePenalty(candidate, negativeGenreIds)
            + preference.delta;
        const collaborativeScore = collaborativeScores.get(getMediaKey("manga", candidate.id)) ?? 0;

        return {popularityScore, qualityScore, preference, contentScore, collaborativeScore};
    }

    function rankManga(candidate: Awaited<ReturnType<typeof getMangaCandidates>>[number]): RecommendationItem {
        // Manga має окрему формулу, бо замість студії важливіші люди, довжина і видавництво.
        const {popularityScore, qualityScore, preference, contentScore, collaborativeScore} = getMangaRawChannels(candidate);
        // Манга: надійний сигнал — collaborative, тож content-fallback ВИМКНЕНО (інакше content-шум без collaborative витісняє знайдене).
        const score = getFinalScore(contentScore, collaborativeScore, settings, mangaBlend, mangaScale, false);
        const feedbackAction = feedbackByKey.get(getMediaKey("manga", candidate.id))?.action ?? null;

        return {
            type: "manga",
            item: candidate,
            score,
            contentScore,
            collaborativeScore,
            scorePercent: 0,
            contentScorePercent: 0,
            collaborativeScorePercent: 0,
            feedbackAction,
            reasons: getTopReasons(
                candidate,
                weights,
                "manga",
                collaborativeScore,
                [...preference.reasons, ...getMangaExtraReasons(candidate, weights, popularityScore, qualityScore)],
            ),
        };
    }

    // Спершу шкали каналів з усього пулу кандидатів, далі нормалізований adaptive-blend у rankAnime/rankManga.
    animeScale = getHybridScoreScale(
        animeCandidates
            .filter((candidate) => !shouldBlockAnimeCandidate(candidate, weights))
            .map(getAnimeRawChannels),
    );
    mangaScale = getHybridScoreScale(mangaCandidates.map(getMangaRawChannels));

    const rankedAnime = normalizeRecommendationScores(
        animeCandidates
            .filter((candidate) => !shouldBlockAnimeCandidate(candidate, weights))
            .map(rankAnime)
            .filter((item) => shouldKeepRecommendation(item, settings))
            .sort((left, right) => compareRecommendations(left, right, settings))
            .slice(0, RECOMMENDATION_LIMIT),
    ).filter((item) => item.scorePercent >= settings.minScore);
    const rankedManga = normalizeRecommendationScores(
        mangaCandidates
            .map(rankManga)
            .filter((item) => shouldKeepRecommendation(item, settings))
            .sort((left, right) => compareRecommendations(left, right, settings))
            .slice(0, RECOMMENDATION_LIMIT),
    ).filter((item) => item.scorePercent >= settings.minScore);

    const RAIL_LIMIT = 12;
    const rails: RecommendationRails | undefined = options.includeRails ? ((): RecommendationRails => {
        const affinityGenreIds = new Set<number>();
        for (const [genreId, weight] of weights.genreWeights) {
            if (weight > 0) {
                affinityGenreIds.add(genreId);
            }
        }

        const ratingValues: number[] = [];
        for (const candidate of animeCandidates) {
            const averageRating = getAnimeQualityStats(candidate).averageRating;
            if (typeof averageRating === "number") {
                ratingValues.push(averageRating);
            }
        }
        for (const candidate of mangaCandidates) {
            const averageRating = getMangaQualityStats(candidate).averageRating;
            if (typeof averageRating === "number") {
                ratingValues.push(averageRating);
            }
        }
        const globalMean = ratingValues.length > 0
            ? ratingValues.reduce((sum, value) => sum + value, 0) / ratingValues.length
            : 6;

        // "Для тебе": окремо аніме й манга (сторінка показує їх різними вкладками). Якщо змішати
        // в один список зі спільним лімітом, багатший пул манги витісняє аніме (у новачка бали
        // манги збиваються в один кластер угорі) — тому ранжуємо кожен тип у власному ліміті.
        // Усередині типу — MMR-переранжування заради різноманіття жанрів.
        const genreIdsByAnimeId = new Map(animeCandidates.map((candidate) => [candidate.id, candidate.genres.map((genreItem) => genreItem.genreId)]));
        const genreIdsByMangaId = new Map(mangaCandidates.map((candidate) => [candidate.id, candidate.genres.map((genreItem) => genreItem.genreId)]));
        const toForYouInput = (entry: RecommendationItem) => ({
            item: entry,
            relevance: entry.score,
            genreIds: entry.type === "anime"
                ? (genreIdsByAnimeId.get(entry.item.id) ?? [])
                : (genreIdsByMangaId.get(entry.item.id) ?? []),
        });
        const forYouAnime = mmrRerank(rankedAnime.map(toForYouInput), {limit: RAIL_LIMIT}).map((entry) => entry.item);
        const forYouManga = mmrRerank(rankedManga.map(toForYouInput), {limit: RAIL_LIMIT}).map((entry) => entry.item);
        const forYou = [...forYouAnime, ...forYouManga];

        // "Приховані перлини": висока Bayesian-оцінка + низька популярність.
        const animeGems = selectHiddenGems(
            animeCandidates.map((candidate) => ({
                item: candidate,
                averageRating: getAnimeQualityStats(candidate).averageRating,
                ratingCount: getAnimeQualityStats(candidate).ratingCount,
                popularity: getAnimePopularityStats(candidate).listCount,
                genreIds: candidate.genres.map((genreItem) => genreItem.genreId),
            })),
            {globalMean, excludedGenreIds: effectiveExcludedGenreIds, affinityGenreIds, limit: RAIL_LIMIT},
        ).map((gem) => ({item: rankAnime(gem.item), shrunkRating: gem.shrunkRating}));
        const mangaGems = selectHiddenGems(
            mangaCandidates.map((candidate) => ({
                item: candidate,
                averageRating: getMangaQualityStats(candidate).averageRating,
                ratingCount: getMangaQualityStats(candidate).ratingCount,
                popularity: getMangaPopularityStats(candidate).listCount,
                genreIds: candidate.genres.map((genreItem) => genreItem.genreId),
            })),
            {globalMean, excludedGenreIds: effectiveExcludedGenreIds, affinityGenreIds, limit: RAIL_LIMIT},
        ).map((gem) => ({item: rankManga(gem.item), shrunkRating: gem.shrunkRating}));
        const gems = [...animeGems, ...mangaGems]
            .sort((left, right) => right.shrunkRating - left.shrunkRating)
            .slice(0, RAIL_LIMIT)
            .map((gem) => gem.item);

        // "Цей сезон для тебе": airing-тайтли поточного сезону, без уже відомих.
        const {season, year} = getCurrentSeason();
        const seasonRail = selectSeasonalCandidates(
            animeCandidates.map((candidate) => ({
                item: candidate,
                id: candidate.id,
                dateRelease: candidate.dateRelease,
                status: candidate.status,
                genreIds: candidate.genres.map((genreItem) => genreItem.genreId),
            })),
            {season, year, knownIds: excludedAnimeIdSet, excludedGenreIds: effectiveExcludedGenreIds, limit: RAIL_LIMIT},
        ).map((candidate) => rankAnime(candidate));

        // Кросс-медіа адаптації: за уподобаними тайтлами — їх адаптації в іншому форматі,
        // обмежені пулом кандидатів (тож виключення/відомі автоматично враховані).
        const adaptationSuggestions = getAdaptationSuggestions(
            mediaRelations,
            {animeIds: [...positiveAnimeIds], mangaIds: [...positiveMangaIds]},
            {animeIds: knownAnimeIds, mangaIds: knownMangaIds},
        );
        const animeCandidateById = new Map(animeCandidates.map((candidate) => [candidate.id, candidate]));
        const mangaCandidateById = new Map(mangaCandidates.map((candidate) => [candidate.id, candidate]));
        const crossMedia: RecommendationItem[] = [];
        for (const suggestion of adaptationSuggestions) {
            if (crossMedia.length >= RAIL_LIMIT) {
                break;
            }

            if (suggestion.type === "anime") {
                const candidate = animeCandidateById.get(suggestion.id);
                if (candidate) {
                    crossMedia.push(rankAnime(candidate));
                }
            } else {
                const candidate = mangaCandidateById.get(suggestion.id);
                if (candidate) {
                    crossMedia.push(rankManga(candidate));
                }
            }
        }

        // Профіль смаку: топ-жанри за позитивною affinity (імена резолвляться у UI).
        const tasteGenres = [...weights.genreWeights.entries()]
            .filter(([, weight]) => weight > 0)
            .sort((left, right) => right[1] - left[1])
            .slice(0, 8)
            .map(([genreId, weight]) => ({genreId, weight}));

        return {forYou, gems, season: seasonRail, crossMedia, tasteGenres};
    })() : undefined;

    return {
        anime: rankedAnime,
        manga: rankedManga,
        rails,
        stats: {
            animeListCount: animeList.length,
            mangaListCount: mangaList.length,
            ratedCount,
            reviewSignalCount: reviews.length + reviewReactionReviews.length,
            favoriteSignalCount: favoriteMedia.length,
            peopleFavoriteCount: rawFavoritePeople.length,
            feedbackSignalCount: feedbackSignals.length,
            similarUserCount: similarUserIds.length,
            droppedCount: droppedAnimeIds.length + droppedMangaIds.length,
            droppedRelatedExclusionCount: droppedRelationExclusions.count,
            franchisePrerequisiteExclusionCount: franchisePrerequisiteExclusions.count,
            excludedGenreCount: effectiveExcludedGenreIds.size,
            exclusionThinResult: isExclusionThinResult(
                effectiveExcludedGenreIds.size,
                rankedAnime.length + rankedManga.length,
            ),
            hasEnoughData,
        },
    };
}
