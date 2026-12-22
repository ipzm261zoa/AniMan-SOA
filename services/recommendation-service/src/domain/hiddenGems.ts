// Шукаємо "приховані перлини" — тайтли з хорошою оцінкою, які ще мало хто бачив.
export const GEMS_CONFIG = {
    /// Кількість "уявних" голосів для згладжування: щоб пара відгуків не роздувала рейтинг нікому не відомого тайтлу.
    priorCount: 20,
    /// Мінімальна згладжена оцінка (шкала 1..10), щоб вважати тайтл перлиною.
    shrunkRatingThreshold: 7.5,
    /// Тайтл вважається маловідомим, якщо його популярність — у нижній чверті серед усіх кандидатів.
    popularityPercentile: 0.25,
    /// Мінімум реальних оцінок: перлина — це підтверджена якість, тому тайтли без оцінок (чи майже
    /// без них) не враховуються. Інакше в каталозі з малою кількістю оцінок неоцінені тайтли
    /// успадковують високе середнє по каталогу й хибно стають "перлинами".
    minRatingCount: 5,
} as const;

/**
 * Згладжуємо оцінку: якщо мало голосів — підтягуємо до середнього по всьому каталогу,
 * якщо багато — довіряємо власній середній оцінці тайтлу.
 */
export function getBayesianRating(
    averageRating: number | null,
    ratingCount: number,
    globalMean: number,
    priorCount: number = GEMS_CONFIG.priorCount,
): number {
    if (averageRating === null || !Number.isFinite(averageRating) || ratingCount <= 0) {
        return globalMean;
    }

    return (priorCount * globalMean + ratingCount * averageRating) / (priorCount + ratingCount);
}

/// Знаходить значення на заданому відсотку (0..1) відсортованого масиву. Порожній масив -> 0.
export function percentileThreshold(values: number[], percentile: number): number {
    if (values.length === 0) {
        return 0;
    }

    const sorted = [...values].sort((left, right) => left - right);
    const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(percentile * (sorted.length - 1))));

    return sorted[index];
}

export type GemCandidate<T> = {
    item: T;
    averageRating: number | null;
    ratingCount: number;
    popularity: number;
    genreIds: number[];
};

export type HiddenGem<T> = {
    item: T;
    shrunkRating: number;
};

/**
 * Відбирає "приховані перлини": гарна згладжена оцінка і низька популярність.
 * Заблоковані жанри не потрапляють; тайтли, що збігаються з улюбленими жанрами, ставляться вище.
 */
export function selectHiddenGems<T>(
    candidates: GemCandidate<T>[],
    options: {
        globalMean: number;
        excludedGenreIds?: Set<number>;
        affinityGenreIds?: Set<number>;
        shrunkRatingThreshold?: number;
        popularityPercentile?: number;
        minRatingCount?: number;
        limit?: number;
    },
): HiddenGem<T>[] {
    const threshold = options.shrunkRatingThreshold ?? GEMS_CONFIG.shrunkRatingThreshold;
    const popularityPercentile = options.popularityPercentile ?? GEMS_CONFIG.popularityPercentile;
    const minRatingCount = options.minRatingCount ?? GEMS_CONFIG.minRatingCount;
    const excluded = options.excludedGenreIds ?? new Set<number>();
    const affinity = options.affinityGenreIds ?? new Set<number>();

    const popularityThreshold = percentileThreshold(candidates.map((candidate) => candidate.popularity), popularityPercentile);

    const gems = candidates
        .filter((candidate) => excluded.size === 0 || !candidate.genreIds.some((genreId) => excluded.has(genreId)))
        // Перлиною може бути лише тайтл із достатньою кількістю реальних оцінок (без них немає чого "ховати").
        .filter((candidate) => candidate.ratingCount >= minRatingCount)
        .map((candidate) => ({
            candidate,
            shrunkRating: getBayesianRating(candidate.averageRating, candidate.ratingCount, options.globalMean),
        }))
        .filter(({candidate, shrunkRating}) => shrunkRating >= threshold && candidate.popularity <= popularityThreshold)
        .map(({candidate, shrunkRating}) => ({
            item: candidate.item,
            shrunkRating,
            affinityMatches: affinity.size === 0
                ? 0
                : candidate.genreIds.reduce((count, genreId) => count + (affinity.has(genreId) ? 1 : 0), 0),
        }))
        .sort((left, right) => (right.affinityMatches - left.affinityMatches) || (right.shrunkRating - left.shrunkRating));

    const limited = typeof options.limit === "number" ? gems.slice(0, options.limit) : gems;

    return limited.map(({item, shrunkRating}) => ({item, shrunkRating}));
}
