import type {RecommendationWeightMaps} from "@/features/recommendations/data/recommendationTypes";

// Прибираємо небажані тайтли: повністю — якщо жанр заблоковано, трохи знижуємо — якщо жанр просто нецікавий.
export const EXCLUSION_CONFIG = {
    /// Якщо вага жанру нижча цього значення — вважаємо, що він користувачу не подобається.
    learnedNegativeThreshold: -0.5,
    /// Наскільки знижуємо бал тайтлу за кожен нецікавий жанр (знижуємо, але не видаляємо).
    learnedNegativePenalty: 0.4,
    /// Якщо після фільтрації залишилось менше тайтлів — показуємо повідомлення замість порожнього екрана.
    thinResultThreshold: 3,
} as const;

type GenreCarrier = {genres: {genreId: number}[]};

/// Очищає список id жанрів: залишає лише додатні цілі числа, без повторів.
export function normalizeExclusionGenreIds(ids: readonly unknown[]): number[] {
    const seen = new Set<number>();

    for (const raw of ids) {
        const id = Number(raw);

        if (Number.isInteger(id) && id > 0) {
            seen.add(id);
        }
    }

    return [...seen];
}

export function hasExcludedGenre(candidate: GenreCarrier, excludedGenreIds: Set<number>): boolean {
    if (excludedGenreIds.size === 0) {
        return false;
    }

    return candidate.genres.some((genreItem) => excludedGenreIds.has(genreItem.genreId));
}

/// Повністю прибирає тайтли, якщо хоча б один їх жанр заблокований користувачем.
export function filterExcludedGenres<T extends GenreCarrier>(candidates: T[], excludedGenreIds: Set<number>): T[] {
    if (excludedGenreIds.size === 0) {
        return candidates;
    }

    return candidates.filter((candidate) => !hasExcludedGenre(candidate, excludedGenreIds));
}

/// Знаходить жанри, які користувач явно уникає — ті, що набрали низьку вагу через погані оцінки або ранній кидок.
export function getLearnedNegativeGenreIds(
    weights: RecommendationWeightMaps,
    threshold: number = EXCLUSION_CONFIG.learnedNegativeThreshold,
): Set<number> {
    const negative = new Set<number>();

    for (const [genreId, weight] of weights.genreWeights) {
        if (weight <= threshold) {
            negative.add(genreId);
        }
    }

    return negative;
}

/// Злегка знижуємо бал тайтлу за кожен нецікавий жанр. Тайтл залишається у видачі, лише опускається нижче.
export function getLearnedNegativePenalty(
    candidate: GenreCarrier,
    negativeGenreIds: Set<number>,
    penalty: number = EXCLUSION_CONFIG.learnedNegativePenalty,
): number {
    if (negativeGenreIds.size === 0) {
        return 0;
    }

    let matches = 0;

    for (const genreItem of candidate.genres) {
        if (negativeGenreIds.has(genreItem.genreId)) {
            matches += 1;
        }
    }

    return matches * penalty;
}

/// Перевіряє, чи після фільтрації залишилось дуже мало тайтлів — щоб показати підказку, а не порожній список.
export function isExclusionThinResult(
    excludedGenreCount: number,
    resultCount: number,
    threshold: number = EXCLUSION_CONFIG.thinResultThreshold,
): boolean {
    return excludedGenreCount > 0 && resultCount < threshold;
}
