export const COLLABORATIVE_CONFIDENCE_DAMPING = 2;

export type WeightedMediaVector = Map<string, number>;

export type WeightedSimilarityDetails = {
    dotProduct: number;
    leftNorm: number;
    rightNorm: number;
    commonCount: number;
    cosine: number;
    confidence: number;
    similarity: number;
};

export type CollaborativeScoreAccumulator = Map<string, {
    weightedScoreSum: number;
    similaritySum: number;
}>;

export function getPositiveMediaVector(weights: WeightedMediaVector): WeightedMediaVector {
    const vector: WeightedMediaVector = new Map();

    for (const [key, weight] of weights) {
        if (Number.isFinite(weight) && weight > 0) {
            vector.set(key, weight);
        }
    }

    return vector;
}

export function getVectorNorm(vector: WeightedMediaVector) {
    let sum = 0;

    for (const weight of vector.values()) {
        if (Number.isFinite(weight) && weight > 0) {
            sum += weight ** 2;
        }
    }

    return Math.sqrt(sum);
}

export function getOverlapConfidence(commonCount: number, damping = COLLABORATIVE_CONFIDENCE_DAMPING) {
    if (commonCount <= 0) {
        return 0;
    }

    return commonCount / (commonCount + Math.max(0, damping));
}

export function getWeightedSimilarityDetails(
    leftVector: WeightedMediaVector,
    rightVector: WeightedMediaVector,
    confidenceDamping = COLLABORATIVE_CONFIDENCE_DAMPING,
): WeightedSimilarityDetails {
    let dotProduct = 0;
    let commonCount = 0;
    const leftNorm = getVectorNorm(leftVector);
    const rightNorm = getVectorNorm(rightVector);

    for (const [key, leftWeight] of leftVector) {
        const rightWeight = rightVector.get(key) ?? 0;

        if (leftWeight <= 0 || rightWeight <= 0) {
            continue;
        }

        dotProduct += leftWeight * rightWeight;
        commonCount += 1;
    }

    const rawCosine = leftNorm > 0 && rightNorm > 0
        ? dotProduct / (leftNorm * rightNorm)
        : 0;
    const cosine = Math.max(0, Math.min(1, rawCosine));
    const confidence = getOverlapConfidence(commonCount, confidenceDamping);

    return {
        dotProduct,
        leftNorm,
        rightNorm,
        commonCount,
        cosine,
        confidence,
        similarity: cosine * confidence,
    };
}

export function createCollaborativeScoreAccumulator(): CollaborativeScoreAccumulator {
    return new Map();
}

export function addCollaborativeScore(
    accumulator: CollaborativeScoreAccumulator,
    key: string,
    similarity: number,
    itemWeight: number,
) {
    if (!Number.isFinite(similarity) || !Number.isFinite(itemWeight) || similarity <= 0 || itemWeight <= 0) {
        return;
    }

    const current = accumulator.get(key) ?? {
        weightedScoreSum: 0,
        similaritySum: 0,
    };

    accumulator.set(key, {
        weightedScoreSum: current.weightedScoreSum + similarity * itemWeight,
        similaritySum: current.similaritySum + similarity,
    });
}

export function finalizeCollaborativeScores(accumulator: CollaborativeScoreAccumulator) {
    const scores = new Map<string, number>();

    for (const [key, value] of accumulator) {
        if (value.similaritySum <= 0) {
            continue;
        }

        scores.set(key, value.weightedScoreSum / value.similaritySum);
    }

    return scores;
}
