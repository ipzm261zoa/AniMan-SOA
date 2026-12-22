import type {MediaRef} from "@animan/contracts";
import {shouldExcludeRecommendationFeedback} from "../domain/feedback";
import {isDroppedListStatus, isPlannedListStatus} from "../domain/recommendationWeights";
import {getDroppedRelationExclusions, getMissingPrerequisiteExclusions} from "../domain/userPreferenceProfile";
import type {IdsByType} from "../storage/coreReader";
import {idsByType, type UserSignals} from "./signals";

export type UserHistory = {
    /// Твори, з якими користувач уже знайомий.
    known: IdsByType;
    /// Твори, яких не має бути у видачі.
    excluded: IdsByType;
    droppedCount: number;
    droppedRelatedCount: number;
    missingPrerequisiteCount: number;
};

const unique = (ids: number[]) => [...new Set(ids)];

export function summarizeHistory({list, reviews, likedReviews, favorites, feedback, relations}: UserSignals): UserHistory {
    const known = idsByType([
        ...list.map((entry) => entry.media),
        ...reviews.map((entry) => entry.media),
        ...favorites,
        ...feedback.filter((entry) => entry.action === "INTERESTED"),
        ...likedReviews.map((entry) => entry.media),
    ]);
    const dropped = idsByType(list.filter((entry) => isDroppedListStatus(entry.status)).map((entry) => entry.media));
    const droppedRelated = getDroppedRelationExclusions(relations, dropped.anime, dropped.manga);
    const missingPrerequisites = getMissingPrerequisiteExclusions(relations, known.anime, known.manga);

    // Переглянуте, прочитане і кинуте не радимо, а заплановане лишаємо у видачі.
    const direct: MediaRef[] = [
        ...list.filter((entry) => !isPlannedListStatus(entry.status)).map((entry) => entry.media),
        ...feedback.filter((entry) => shouldExcludeRecommendationFeedback(entry.action)),
    ];
    const excluded = idsByType(direct);

    return {
        known,
        excluded: {
            anime: unique([...excluded.anime, ...droppedRelated.animeIds, ...missingPrerequisites.animeIds]),
            manga: unique([...excluded.manga, ...droppedRelated.mangaIds, ...missingPrerequisites.mangaIds]),
        },
        droppedCount: dropped.anime.length + dropped.manga.length,
        droppedRelatedCount: droppedRelated.count,
        missingPrerequisiteCount: missingPrerequisites.count,
    };
}
