// Сезон визначаємо з дати виходу — ніяких захардкоджених значень.
export type Season = "WINTER" | "SPRING" | "SUMMER" | "FALL";

const ONGOING_TOKENS = ["онго", "ongoing", "airing", "видається", "виходить"];

/// Визначає пору року за UTC-місяцем: гру-лют — зима, бер-тра — весна, чер-сер — літо, вер-лис — осінь.
export function getSeasonFromDate(date: Date): Season {
    const month = date.getUTCMonth();

    if (month === 11 || month <= 1) {
        return "WINTER";
    }

    if (month <= 4) {
        return "SPRING";
    }

    if (month <= 7) {
        return "SUMMER";
    }

    return "FALL";
}

/// Повертає рік сезону: грудень — частина зими наступного року (стандарт аніме-індустрії).
export function getSeasonYear(date: Date): number {
    return date.getUTCMonth() === 11 ? date.getUTCFullYear() + 1 : date.getUTCFullYear();
}

/// Повертає поточний сезон і рік. За замовчуванням — сьогодні; у тестах можна передати довільну дату.
export function getCurrentSeason(now: Date = new Date()): {season: Season; year: number} {
    return {season: getSeasonFromDate(now), year: getSeasonYear(now)};
}

export function isOngoingStatus(status: string): boolean {
    const normalized = status.trim().toLowerCase();

    return ONGOING_TOKENS.some((token) => normalized.includes(token));
}

export type SeasonalCandidate<T> = {
    item: T;
    id: number;
    dateRelease: Date | null;
    status: string;
    genreIds: number[];
};

/**
 * Перевіряє, чи тайтл належить до цього сезону: вийшов у потрібному сезоні або зараз ще виходить.
 */
export function isSeasonalCandidate<T>(candidate: SeasonalCandidate<T>, season: Season, year: number): boolean {
    if (candidate.dateRelease) {
        const releasedThisSeason = getSeasonFromDate(candidate.dateRelease) === season
            && getSeasonYear(candidate.dateRelease) === year;

        if (releasedThisSeason) {
            return true;
        }
    }

    return isOngoingStatus(candidate.status);
}

/**
 * Збирає тайтли поточного сезону: прибирає ті, що користувач вже знає, та ті із заблокованими жанрами.
 * Порядок зі вхідного списку зберігається (сортування за вподобаннями виконується до виклику).
 */
export function selectSeasonalCandidates<T>(
    candidates: SeasonalCandidate<T>[],
    options: {
        season: Season;
        year: number;
        knownIds?: Set<number>;
        excludedGenreIds?: Set<number>;
        limit?: number;
    },
): T[] {
    const known = options.knownIds ?? new Set<number>();
    const excluded = options.excludedGenreIds ?? new Set<number>();

    const selected = candidates.filter((candidate) => {
        if (known.has(candidate.id)) {
            return false;
        }

        if (excluded.size > 0 && candidate.genreIds.some((genreId) => excluded.has(genreId))) {
            return false;
        }

        return isSeasonalCandidate(candidate, options.season, options.year);
    });

    const limited = typeof options.limit === "number" ? selected.slice(0, options.limit) : selected;

    return limited.map((candidate) => candidate.item);
}
