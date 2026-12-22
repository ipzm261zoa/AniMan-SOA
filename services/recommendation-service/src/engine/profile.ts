import type {MediaType} from "@animan/contracts";
import {applyColdStartSeeds} from "../domain/coldStart";
import {getRecommendationFeedbackWeight} from "../domain/feedback";
import {getImplicitListWeight, getProgressRatio} from "../domain/implicitSignals";
import {getReviewWeight} from "../domain/recommendationWeights";
import type {MediaFeatures, RecommendationWeightMaps} from "../domain/types";
import {
    addAnimeLengthSignal,
    addMangaLengthSignal,
    addMediaFeature,
    addWeight,
    createRecommendationWeightMaps,
    getRelatedMediaSignals,
} from "../domain/userPreferenceProfile";
import type {ListEntry} from "../storage/coreReader";
import {isTasteFeedback, keyOf, type UserSignals} from "./signals";

const FAVORITE_WEIGHT = 1.5;
const FAVORITE_PERSON_WEIGHT = 1.4;
/// Вподобаний чужий відгук говорить про смак слабше, ніж власний.
const LIKED_REVIEW_FACTOR = 0.35;

export type TasteProfile = {
    weights: RecommendationWeightMaps;
    mediaWeights: Map<string, number>;
    positiveIds: Record<MediaType, Set<number>>;
};

function getListEntryProgress({media, progress}: ListEntry): number | null {
    if (media.type === "anime") {
        return "episodes" in progress ? getProgressRatio(progress.episodes, media.episodes) : null;
    }

    return "chapters" in progress
        ? getProgressRatio(progress.chapters, media.chapters) ?? getProgressRatio(progress.volumes, media.volumes)
        : null;
}

function addLengthSignal(weights: RecommendationWeightMaps, {media, status}: ListEntry) {
    if (media.type === "anime") {
        addAnimeLengthSignal(weights, status, media.episodes);
    } else {
        addMangaLengthSignal(weights, status, media.chapters, media.volumes);
    }
}

export function buildTasteProfile(signals: UserSignals, coldStartGenreIds: number[]): TasteProfile {
    const weights = createRecommendationWeightMaps();
    const mediaWeights = new Map<string, number>();
    const positiveIds = {anime: new Set<number>(), manga: new Set<number>()};

    function add(media: MediaFeatures | undefined, weight: number) {
        if (!media) {
            return;
        }

        addMediaFeature(media, weight, mediaWeights, weights);

        if (weight > 0) {
            positiveIds[media.type].add(media.id);
        }
    }

    for (const entry of signals.list) {
        addLengthSignal(weights, entry);
        add(entry.media, getImplicitListWeight(entry.status, entry.score, getListEntryProgress(entry)));
    }

    for (const review of signals.reviews) {
        add(review.media, getReviewWeight(review.score));
    }

    for (const favorite of signals.favorites) {
        add(signals.features.get(keyOf(favorite)), FAVORITE_WEIGHT);
    }

    for (const personId of signals.favoritePeopleIds) {
        addWeight(weights.peopleWeights, personId, FAVORITE_PERSON_WEIGHT);
    }

    for (const entry of signals.feedback.filter(isTasteFeedback)) {
        add(signals.features.get(keyOf(entry)), getRecommendationFeedbackWeight(entry.action));
    }

    for (const review of signals.likedReviews) {
        add(review.media, getReviewWeight(review.score) * LIKED_REVIEW_FACTOR);
    }

    applyColdStartSeeds(weights, {genreIds: coldStartGenreIds});

    // Продовження, адаптації та інші частини франшизи вподобаних творів отримують бонус.
    const related = getRelatedMediaSignals(signals.relations, [...positiveIds.anime], [...positiveIds.manga]);
    weights.positiveRelatedAnimeIds = related.animeIds;
    weights.positiveRelatedMangaIds = related.mangaIds;

    return {weights, mediaWeights, positiveIds};
}
