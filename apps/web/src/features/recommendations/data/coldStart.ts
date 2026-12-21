import {addWeight, createRecommendationWeightMaps} from "@/features/recommendations/data/userPreferenceProfile";
import type {RecommendationWeightMaps} from "@/features/recommendations/data/recommendationTypes";

// Новий користувач ще нічого не переглядав, тому беремо жанри, які він обрав при реєстрації,
// і будуємо на їх основі перші рекомендації.
export const COLD_START_CONFIG = {
    /// Вага кожного обраного жанру в початковому профілі.
    genreSeedWeight: 1,
} as const;

export type ColdStartSeeds = {
    genreIds?: number[];
};

export function hasColdStartSeeds(seeds: ColdStartSeeds | undefined): boolean {
    return Boolean(seeds?.genreIds && seeds.genreIds.length > 0);
}

// Додає вибрані жанри до профілю користувача.
// Нічого не робить, якщо жанри не передані.
export function applyColdStartSeeds(weights: RecommendationWeightMaps, seeds: ColdStartSeeds | undefined): void {
    if (!seeds?.genreIds) {
        return;
    }

    for (const genreId of seeds.genreIds) {
        addWeight(weights.genreWeights, genreId, COLD_START_CONFIG.genreSeedWeight);
    }
}

/**
 * Будує профіль ваг лише з початкових жанрів (для тестів і нових користувачів без активності).
 */
export function buildColdStartWeights(seeds: ColdStartSeeds): RecommendationWeightMaps {
    const weights = createRecommendationWeightMaps();
    applyColdStartSeeds(weights, seeds);

    return weights;
}
