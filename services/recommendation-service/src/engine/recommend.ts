import {
    DEFAULT_RECOMMENDATION_SETTINGS,
    type MediaRef,
    type MediaType,
    type RecommendationRequest,
    type RecommendationResponse,
    type RecommendationStatsData,
} from "@animan/contracts";
import {getAdaptiveBlend} from "../domain/hybridBlend";
import {getLearnedNegativeGenreIds, isExclusionThinResult} from "../domain/recommendationExclusions";
import {scoreBySimilarUsers} from "./collaborative";
import {summarizeHistory} from "./history";
import {createPool, getPoolGenreIdf} from "./pool";
import {buildTasteProfile} from "./profile";
import {buildRails} from "./rails";
import {ANIME_RULES, createRanker, MANGA_RULES, type RankingContext} from "./ranking";
import {collectSignals, countInteractions, isTasteFeedback, keyOf, type RecommendationSources} from "./signals";

/// hidden доступний лише офлайн-оцінці: через HTTP його не передають.
export type RecommendOptions = RecommendationRequest & {hidden?: MediaRef[]};

const EMPTY_STATS: RecommendationStatsData = {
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
};

/// Етапи: сигнали → історія і профіль смаку → схожі користувачі та кандидати → ранжування → добірки.
export async function recommend(
    sources: RecommendationSources,
    userId: string,
    options: RecommendOptions = {},
): Promise<RecommendationResponse> {
    const {core} = sources;
    const coldStartGenreIds = options.coldStartGenreIds ?? [];
    const signals = await collectSignals(sources, userId, new Set((options.hidden ?? []).map(keyOf)));
    const interactionCount = countInteractions(signals);
    const hasEnoughData = interactionCount + signals.favoritePeopleIds.length > 0;

    if (!hasEnoughData && coldStartGenreIds.length === 0) {
        return {anime: [], manga: [], stats: EMPTY_STATS};
    }

    const history = summarizeHistory(signals);
    const profile = buildTasteProfile(signals, coldStartGenreIds);
    const excludedGenreIds = new Set(signals.excludedGenreIds);
    const [collaborative, animePool, mangaPool] = await Promise.all([
        scoreBySimilarUsers(core, userId, profile.mediaWeights, history.excluded),
        createPool(core, "anime", core.animeCandidates(history.excluded.anime, options.anime), excludedGenreIds),
        createPool(core, "manga", core.mangaCandidates(history.excluded.manga, options.manga), excludedGenreIds),
    ]);

    const settings = options.settings ?? DEFAULT_RECOMMENDATION_SETTINGS;
    // Власні налаштування користувача важливіші за автоматичний добір ваг.
    const blendFor = (type: MediaType) => (options.settings ? settings : getAdaptiveBlend(interactionCount, type));
    const context: RankingContext = {
        settings,
        weights: profile.weights,
        genreIdf: getPoolGenreIdf([...animePool.candidates, ...mangaPool.candidates]),
        negativeGenreIds: getLearnedNegativeGenreIds(profile.weights),
        collaborativeScores: collaborative.scores,
        feedback: new Map(signals.feedback.map((entry) => [keyOf(entry), entry.action])),
    };
    const anime = createRanker(animePool, ANIME_RULES, blendFor("anime"), context);
    const manga = createRanker(mangaPool, MANGA_RULES, blendFor("manga"), context);
    const topAnime = anime.top();
    const topManga = manga.top();

    return {
        anime: topAnime,
        manga: topManga,
        rails: options.includeRails
            ? buildRails({anime, manga, topAnime, topManga, profile, history, relations: signals.relations, excludedGenreIds})
            : undefined,
        stats: {
            animeListCount: signals.list.filter((entry) => entry.media.type === "anime").length,
            mangaListCount: signals.list.filter((entry) => entry.media.type === "manga").length,
            ratedCount: signals.list.filter((entry) => entry.score).length,
            reviewSignalCount: signals.reviews.length + signals.likedReviews.length,
            favoriteSignalCount: signals.favorites.length,
            peopleFavoriteCount: signals.favoritePeopleIds.length,
            feedbackSignalCount: signals.feedback.filter(isTasteFeedback).length,
            similarUserCount: collaborative.similarUserCount,
            droppedCount: history.droppedCount,
            droppedRelatedExclusionCount: history.droppedRelatedCount,
            franchisePrerequisiteExclusionCount: history.missingPrerequisiteCount,
            excludedGenreCount: excludedGenreIds.size,
            exclusionThinResult: isExclusionThinResult(excludedGenreIds.size, topAnime.length + topManga.length),
            hasEnoughData,
        },
    };
}
