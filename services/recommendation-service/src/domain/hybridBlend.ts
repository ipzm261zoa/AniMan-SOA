// Що більше в користувача активності, то більше довіряємо схожим користувачам, а не лише жанрам.
// Мало переглядів — більше спираємось на жанри; багато — більше на смаки схожих людей.
export const ADAPTIVE_BLEND_CONFIG = {
    /// При N = halfLife частка жанрового ранжування і ранжування за схожими людьми зрівнюється.
    halfLife: 10,
    /// Навіть за великої активності завжди лишаємо трохи жанрового ранжування.
    minContentShare: 0.2,
    /// При нульовій активності майже все рішення ґрунтується на жанрах.
    maxContentShare: 0.85,
} as const;

export const MEDIA_ADAPTIVE_BLEND_CONFIG = {
    anime: {
        halfLife: 18,
        minContentShare: 0.35,
        maxContentShare: 0.9,
    },
    manga: {
        halfLife: 6,
        minContentShare: 0.1,
        maxContentShare: 0.75,
    },
} as const;

export type AdaptiveBlendMediaType = keyof typeof MEDIA_ADAPTIVE_BLEND_CONFIG;

function clamp(value: number, min: number, max: number) {
    return Math.min(max, Math.max(min, value));
}

function getAdaptiveBlendConfig(type?: AdaptiveBlendMediaType) {
    return type === "anime" || type === "manga"
        ? MEDIA_ADAPTIVE_BLEND_CONFIG[type]
        : ADAPTIVE_BLEND_CONFIG;
}

/**
 * Повертає частку жанрового ранжування (від 0 до 1) залежно від кількості переглядів/читань.
 * Чим більше активності — тим менша частка; результат завжди в межах [min, max].
 */
export function getAdaptiveContentShare(interactionCount: number, type?: AdaptiveBlendMediaType): number {
    const config = getAdaptiveBlendConfig(type);
    const n = Math.max(0, interactionCount);
    const raw = 1 / (1 + n / config.halfLife);

    return clamp(raw, config.minContentShare, config.maxContentShare);
}

/**
 * Повертає ваги жанрового та колаборативного ранжування. Їх сума завжди дорівнює 1.
 */
export function getAdaptiveBlend(interactionCount: number, type?: AdaptiveBlendMediaType): {contentWeight: number; collaborativeWeight: number} {
    const contentWeight = getAdaptiveContentShare(interactionCount, type);

    return {contentWeight, collaborativeWeight: 1 - contentWeight};
}
