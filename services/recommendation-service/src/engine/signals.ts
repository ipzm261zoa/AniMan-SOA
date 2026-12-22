import type {MediaRef, MediaType} from "@animan/contracts";
import {getMediaKey} from "../domain/userPreferenceProfile";
import type {MediaFeatures, MediaRelationRow} from "../domain/types";
import type {CoreReader, IdsByType, ListEntry, ReviewEntry} from "../storage/coreReader";
import type {FeedbackEntry, PreferenceRepository} from "../storage/preferences";

export type RecommendationSources = {core: CoreReader; preferences: PreferenceRepository};

/// Усе, що відомо про смак користувача.
export type UserSignals = {
    list: ListEntry[];
    reviews: ReviewEntry[];
    likedReviews: ReviewEntry[];
    favorites: MediaRef[];
    favoritePeopleIds: number[];
    /// Усі відгуки на рекомендації, зокрема «приховати».
    feedback: FeedbackEntry[];
    /// Ознаки творів з улюбленого і відгуків на рекомендації.
    features: Map<string, MediaFeatures>;
    relations: MediaRelationRow[];
    excludedGenreIds: number[];
};

export const keyOf = ({type, id}: MediaRef) => getMediaKey(type, id);

export function idsByType(refs: MediaRef[]): IdsByType {
    const ids = (type: MediaType) => refs.filter((ref) => ref.type === type).map((ref) => ref.id);

    return {anime: ids("anime"), manga: ids("manga")};
}

/// «Приховати» лише прибирає твір з видачі, а не описує смак.
export const isTasteFeedback = (entry: FeedbackEntry) => entry.action !== "HIDDEN";

/// hidden: твори, які офлайн-оцінка тимчасово вилучає з профілю.
export async function collectSignals(
    {core, preferences}: RecommendationSources,
    userId: string,
    hidden: ReadonlySet<string>,
): Promise<UserSignals> {
    const [list, reviews, likedReviews, favorites, feedback, relations, excludedGenreIds] = await Promise.all([
        core.userLists(userId),
        core.userReviews(userId),
        core.likedReviews(userId),
        core.favorites(userId),
        preferences.feedback(userId),
        core.relations(),
        preferences.excludedGenreIds(userId),
    ]);
    const isVisible = (ref: MediaRef) => !hidden.has(keyOf(ref));
    const visibleFavorites = favorites.media.filter(isVisible);
    const visibleFeedback = feedback.filter(isVisible);
    const features = await core.mediaFeatures(idsByType([...visibleFavorites, ...visibleFeedback.filter(isTasteFeedback)]));

    return {
        list: list.filter((entry) => isVisible(entry.media)),
        reviews: reviews.filter((entry) => isVisible(entry.media)),
        likedReviews: likedReviews.filter((entry) => isVisible(entry.media)),
        favorites: visibleFavorites,
        favoritePeopleIds: favorites.peopleIds,
        feedback: visibleFeedback,
        features: new Map(features.map((media) => [keyOf(media), media])),
        relations,
        excludedGenreIds,
    };
}

/// Кількість взаємодій із творами. Від неї залежить баланс каналів.
export function countInteractions(signals: UserSignals): number {
    return signals.list.length
        + signals.reviews.length
        + signals.likedReviews.length
        + signals.favorites.length
        + signals.feedback.filter(isTasteFeedback).length;
}
