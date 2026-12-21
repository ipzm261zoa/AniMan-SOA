export type QualityStats = {
    averageRating: number | null;
    ratingCount: number;
};

function normalizeAverageRating(value: number | null) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return 0;
    }

    return Math.max(0, Math.min(1, (value - 5) / 5));
}

function getConfidence(count: number) {
    if (count <= 0) {
        return 0;
    }

    return Math.min(1, Math.log1p(count) / Math.log1p(25));
}

export function getQualityScore(stats: QualityStats) {
    return normalizeAverageRating(stats.averageRating) * getConfidence(stats.ratingCount);
}
