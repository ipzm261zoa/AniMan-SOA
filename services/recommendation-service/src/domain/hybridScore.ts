import type {RecommendationSettings} from "@animan/contracts";

export type HybridScoreScale = {
    maxContentScore: number;
    maxCollaborativeScore: number;
};

export type ChannelBlend = {contentWeight: number; collaborativeWeight: number};

type ChannelScores = {
    contentScore: number;
    collaborativeScore: number;
};

export function getHybridScoreScale(items: ChannelScores[]): HybridScoreScale {
    // Шкала береться з найкращих кандидатів поточної видачі для кожного каналу окремо.
    let maxContentScore = 0;
    let maxCollaborativeScore = 0;

    for (const item of items) {
        if (Number.isFinite(item.contentScore) && item.contentScore > maxContentScore) {
            maxContentScore = item.contentScore;
        }

        if (Number.isFinite(item.collaborativeScore) && item.collaborativeScore > maxCollaborativeScore) {
            maxCollaborativeScore = item.collaborativeScore;
        }
    }

    return {maxContentScore, maxCollaborativeScore};
}

export function normalizeChannelScore(score: number, maxScore: number) {
    if (!Number.isFinite(score) || score <= 0 || maxScore <= 0) {
        return 0;
    }

    return Math.min(1, score / maxScore);
}

/**
 * Змішує нормалізовані канали (контент + collaborative) у фінальний бал [0, 1].
 *
 * contentFallback (за замовчуванням true): для типів, де КОНТЕНТ — надійний сигнал (аніме),
 * айтем без колаборативного сигналу ранжуємо за контентом, а не топимо його малою content-вагою.
 * Для манги (де надійний сигнал — COLLABORATIVE) fallback ВИМИКАЄМО: інакше content-шумні манги
 * без collaborative витісняють ті, що знайдені через схожих користувачів (емпірично перевірено калібратором).
 */
export function blendChannels(
    normalizedContent: number,
    normalizedCollaborative: number,
    contentWeight: number,
    collaborativeWeight: number,
    contentFallback = true,
): number {
    if (contentFallback && normalizedCollaborative <= 0) {
        return normalizedContent;
    }

    const totalWeight = Math.max(1e-9, contentWeight + collaborativeWeight);

    return (normalizedContent * contentWeight + normalizedCollaborative * collaborativeWeight) / totalWeight;
}

export function getFinalScore(
    contentScore: number,
    collaborativeScore: number,
    settings: RecommendationSettings,
    scale: HybridScoreScale,
    blend: ChannelBlend = settings,
    contentFallback = true,
): number {
    // Фінальний бал залежить від методу: content, collaborative або hybrid.
    if (settings.method === "content") {
        return contentScore;
    }

    if (settings.method === "collaborative") {
        return collaborativeScore;
    }

    // Гібрид нормалізує обидва канали в [0, 1], щоб контент не домінував лише через більшу шкалу.
    const normalizedContent = normalizeChannelScore(contentScore, scale.maxContentScore);
    const normalizedCollaborative = normalizeChannelScore(collaborativeScore, scale.maxCollaborativeScore);

    return blendChannels(normalizedContent, normalizedCollaborative, blend.contentWeight, blend.collaborativeWeight, contentFallback);
}
