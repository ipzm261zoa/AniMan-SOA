import {
    getRatingWeight,
    isActiveListStatus,
    isCompletedListStatus,
    isDroppedListStatus,
    isOnHoldListStatus,
    isPlannedListStatus,
} from "@/features/recommendations/data/recommendationWeights";

// Визначаємо, наскільки тайтл сподобався користувачу, за його статусом і прогресом.
// Ці числа — ваги кожного стану списку.
export const IMPLICIT_SIGNAL_CONFIG = {
    /// Повторний перегляд/читання — найсильніший знак того, що тайтл дуже сподобався.
    rewatchWeight: 1.6,
    /// Завершено без оцінки — скоріше позитив, але слабкіший за явну хорошу оцінку.
    completedNoScoreWeight: 0.7,
    /// Зараз дивиться/читає — легкий позитивний сигнал.
    activeWeight: 0.5,
    /// "В планах" — людина хоче подивитись, але ще не дивилась.
    plannedIntentWeight: 0.3,
    /// "Відкладено" — ні так, ні ні; нейтрально.
    onHoldWeight: 0,
    /// Якщо кинуто дуже рано (менше 20% переглянуто) — сильний негатив.
    earlyDropThreshold: 0.2,
    earlyDropWeight: -1.4,
    /// Якщо кинуто після середини — слабкий негатив.
    lateDropWeight: -0.4,
    /// Статус невідомий — невеликий позитив за замовчуванням.
    defaultWeight: 0.4,
    /// Додатковий бонус до повторного перегляду, якщо тайтл ще й добре оцінений.
    rewatchScoredBonus: 0.4,
    minWeight: -1.5,
    maxWeight: 2.2,
} as const;

const REWATCH_TOKENS = ["передив", "rewatch", "reread", "re-watch", "re-read"];

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

export function isRewatchListStatus(status: string): boolean {
    const normalized = status.trim().toLowerCase();

    return REWATCH_TOKENS.some((token) => normalized.includes(token));
}

/**
 * Рахує, яку частку тайтлу переглянуто або прочитано (від 0 до 1). Якщо довжина невідома — повертає null.
 * progress — переглянуті серії / прочитані глави або томи; total — загальна довжина тайтлу.
 */
export function getProgressRatio(
    progress: number | null | undefined,
    total: number | null | undefined,
): number | null {
    if (typeof total !== "number" || total <= 0) {
        return null;
    }

    const watched = typeof progress === "number" && progress > 0 ? progress : 0;

    return Math.min(1, watched / total);
}

/**
 * Повертає вагу тайтлу в профілі користувача на основі його статусу та прогресу.
 * Якщо є явна оцінка — вона важливіша; статус враховується лише тоді, коли оцінки немає.
 * Виняток — повторний перегляд: це настільки сильний знак захоплення, що враховується навіть поверх оцінки.
 */
export function getImplicitListWeight(
    status: string,
    score: number | null,
    progressRatio: number | null = null,
): number {
    const config = IMPLICIT_SIGNAL_CONFIG;

    if (isRewatchListStatus(status)) {
        const bonus = typeof score === "number"
            ? Math.max(0, getRatingWeight(score)) * config.rewatchScoredBonus
            : 0;

        return clamp(config.rewatchWeight + bonus, config.minWeight, config.maxWeight);
    }

    // Якщо є оцінка — беремо її; статус не рахуємо додатково, щоб не підвищити вагу двічі.
    if (typeof score === "number") {
        return clamp(getRatingWeight(score), config.minWeight, config.maxWeight);
    }

    // Оцінки немає — визначаємо вагу за статусом і тим, скільки переглянуто.
    if (isDroppedListStatus(status)) {
        if (progressRatio !== null && progressRatio < config.earlyDropThreshold) {
            return config.earlyDropWeight;
        }

        return config.lateDropWeight;
    }

    if (isOnHoldListStatus(status)) {
        return config.onHoldWeight;
    }

    if (isCompletedListStatus(status)) {
        return config.completedNoScoreWeight;
    }

    if (isActiveListStatus(status)) {
        return config.activeWeight;
    }

    if (isPlannedListStatus(status)) {
        return config.plannedIntentWeight;
    }

    return config.defaultWeight;
}
