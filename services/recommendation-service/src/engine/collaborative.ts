import type {MediaRef, MediaType} from "@animan/contracts";
import {
    addCollaborativeScore,
    createCollaborativeScoreAccumulator,
    finalizeCollaborativeScores,
    getPositiveMediaVector,
    getWeightedSimilarityDetails,
    type WeightedMediaVector,
} from "../domain/collaborativeSimilarity";
import {getListWeight, SIMILAR_USER_LIMIT} from "../domain/recommendationWeights";
import type {CoreReader, IdsByType, OtherUserEntry} from "../storage/coreReader";
import {idsByType, keyOf} from "./signals";

export type CollaborativeResult = {scores: Map<string, number>; similarUserCount: number};

const positiveWeight = (entry: OtherUserEntry) => Math.max(0, getListWeight(entry.status, entry.score));

function parseKey(key: string): MediaRef {
    const [type, id] = key.split(":");

    return {type: type as MediaType, id: Number(id)};
}

/// Найближчі за смаком користувачі та їхня схожість.
export function findSimilarUsers(own: WeightedMediaVector, entries: OtherUserEntry[]): Map<string, number> {
    const vectors = new Map<string, WeightedMediaVector>();

    for (const entry of entries) {
        const weight = positiveWeight(entry);

        if (weight > 0) {
            const vector = vectors.get(entry.userId) ?? new Map<string, number>();
            vectors.set(entry.userId, vector.set(keyOf(entry), weight));
        }
    }

    return new Map(
        [...vectors]
            .map(([userId, vector]) => [userId, getWeightedSimilarityDetails(own, vector).similarity] as const)
            .filter(([, similarity]) => similarity > 0)
            .sort((left, right) => right[1] - left[1])
            .slice(0, SIMILAR_USER_LIMIT),
    );
}

export async function scoreBySimilarUsers(
    core: CoreReader,
    userId: string,
    mediaWeights: WeightedMediaVector,
    excluded: IdsByType,
): Promise<CollaborativeResult> {
    const own = getPositiveMediaVector(mediaWeights);
    const overlap = await core.listEntriesFor(idsByType([...own.keys()].map(parseKey)), userId);
    const neighbourIds = new Set(overlap.filter((entry) => positiveWeight(entry) > 0).map((entry) => entry.userId));
    const entries = await core.listEntriesOf([...neighbourIds]);
    const similarUsers = findSimilarUsers(own, entries);
    const excludedIds = {anime: new Set(excluded.anime), manga: new Set(excluded.manga)};
    const accumulator = createCollaborativeScoreAccumulator();

    for (const entry of entries) {
        const similarity = similarUsers.get(entry.userId);

        if (similarity !== undefined && !excludedIds[entry.type].has(entry.id)) {
            addCollaborativeScore(accumulator, keyOf(entry), similarity, positiveWeight(entry));
        }
    }

    return {scores: finalizeCollaborativeScores(accumulator), similarUserCount: similarUsers.size};
}
