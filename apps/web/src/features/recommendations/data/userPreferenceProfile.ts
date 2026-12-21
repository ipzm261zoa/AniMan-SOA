import {
    getAnimeEpisodeBucket,
    getMangaLengthBucket,
    isActiveListStatus,
    isCompletedListStatus,
    isDroppedListStatus,
    isLongLengthBucket,
} from "@/features/recommendations/data/recommendationWeights";
import type {
    MediaFeatureInput,
    MediaType,
    RecommendationWeightMaps,
} from "@/features/recommendations/data/recommendationTypes";

export function addWeight(map: Map<number | string, number>, key: number | string | null | undefined, weight: number) {
    if (key === null || key === undefined || weight === 0) {
        return;
    }

    map.set(key, (map.get(key) ?? 0) + weight);
}

export function getMediaKey(type: MediaType, id: number) {
    return `${type}:${id}`;
}

export function createRecommendationWeightMaps(): RecommendationWeightMaps {
    // Профіль користувача зберігає накопичені позитивні й негативні сигнали.
    return {
        genreWeights: new Map(),
        kindWeights: new Map(),
        releaseStatusWeights: new Map(),
        studioWeights: new Map(),
        publisherWeights: new Map(),
        peopleWeights: new Map(),
        animeLengthWeights: new Map(),
        mangaLengthWeights: new Map(),
        positiveRelatedAnimeIds: new Set(),
        positiveRelatedMangaIds: new Set(),
        droppedLongAnimeSignal: 0,
        positiveLongAnimeSignal: 0,
        droppedLongMangaSignal: 0,
        positiveLongMangaSignal: 0,
    };
}

export function addMediaFeature(
    input: MediaFeatureInput,
    mediaId: number,
    weight: number,
    userMediaWeights: Map<string, number>,
    weights: RecommendationWeightMaps,
) {
    // Один тайтл розкладається на ознаки: жанри, тип, статус релізу, студію/видавництво, людей і довжину.
    userMediaWeights.set(
        getMediaKey(input.type, mediaId),
        (userMediaWeights.get(getMediaKey(input.type, mediaId)) ?? 0) + weight,
    );
    addWeight(weights.kindWeights, input.media.kind, weight * 0.8);
    addWeight(weights.releaseStatusWeights, input.media.status, weight * 0.2);

    if (input.type === "anime") {
        addWeight(weights.studioWeights, input.media.studioId, weight * 0.7);
        addWeight(weights.animeLengthWeights, getAnimeEpisodeBucket(input.media.episodes), weight * 0.5);
    } else {
        addWeight(weights.publisherWeights, input.media.publisherId, weight * 0.5);
        addWeight(weights.mangaLengthWeights, getMangaLengthBucket(input.media.chapters, input.media.volumes), weight * 0.5);
    }

    for (const genreItem of input.media.genres) {
        addWeight(weights.genreWeights, genreItem.genreId, weight);
    }

    for (const person of input.media.staff) {
        addWeight(weights.peopleWeights, person.peopleId, weight * 0.55);
    }
}

export function addAnimeLengthSignal(weights: RecommendationWeightMaps, status: string, episodes: number | null) {
    // Окремо фіксуємо ставлення користувача до довгих anime.
    if (!isLongLengthBucket(getAnimeEpisodeBucket(episodes))) {
        return;
    }

    if (isDroppedListStatus(status)) {
        weights.droppedLongAnimeSignal += 1;
    }

    if (isActiveListStatus(status) || isCompletedListStatus(status)) {
        weights.positiveLongAnimeSignal += 1;
    }
}

export function addMangaLengthSignal(
    weights: RecommendationWeightMaps,
    status: string,
    chapters: number | null,
    volumes: number | null,
) {
    // Окремо фіксуємо ставлення користувача до довгої manga.
    if (!isLongLengthBucket(getMangaLengthBucket(chapters, volumes))) {
        return;
    }

    if (isDroppedListStatus(status)) {
        weights.droppedLongMangaSignal += 1;
    }

    if (isActiveListStatus(status) || isCompletedListStatus(status)) {
        weights.positiveLongMangaSignal += 1;
    }
}

function getEndpointKey(type: MediaType, id: number | null) {
    return id ? getMediaKey(type, id) : null;
}

export function getRelatedMediaSignals(
    relations: {
        fromAnimeId: number | null;
        fromMangaId: number | null;
        toAnimeId: number | null;
        toMangaId: number | null;
        relationType?: string;
    }[],
    seedAnimeIds: number[],
    seedMangaIds: number[],
) {
    // Позитивні зв'язки дають бонус продовженням, адаптаціям та іншим пов'язаним тайтлам.
    const seedKeys = new Set([
        ...seedAnimeIds.map((id) => getMediaKey("anime", id)),
        ...seedMangaIds.map((id) => getMediaKey("manga", id)),
    ]);
    const animeIds = new Set<number>();
    const mangaIds = new Set<number>();

    for (const relation of relations) {
        const fromKeys = [
            getEndpointKey("anime", relation.fromAnimeId),
            getEndpointKey("manga", relation.fromMangaId),
        ].filter(Boolean) as string[];
        const toKeys = [
            getEndpointKey("anime", relation.toAnimeId),
            getEndpointKey("manga", relation.toMangaId),
        ].filter(Boolean) as string[];
        const keys = [...fromKeys, ...toKeys];
        const hasSeed = keys.some((key) => seedKeys.has(key));

        if (!hasSeed) {
            continue;
        }

        for (const key of keys) {
            if (seedKeys.has(key)) {
                continue;
            }

            const [type, rawId] = key.split(":");
            const id = Number(rawId);

            if (!Number.isInteger(id)) {
                continue;
            }

            if (type === "anime") {
                animeIds.add(id);
            }

            if (type === "manga") {
                mangaIds.add(id);
            }
        }
    }

    return {
        animeIds,
        mangaIds,
    };
}

export function getDroppedRelationExclusions(
    relations: {
        fromAnimeId: number | null;
        fromMangaId: number | null;
        toAnimeId: number | null;
        toMangaId: number | null;
        relationType?: string;
    }[],
    droppedAnimeIds: number[],
    droppedMangaIds: number[],
) {
    // Якщо користувач кинув тайтл, прибираємо з рекомендацій пов'язану компоненту франшизи.
    const droppedAnimeIdSet = new Set(droppedAnimeIds);
    const droppedMangaIdSet = new Set(droppedMangaIds);
    const droppedKeys = new Set([
        ...droppedAnimeIds.map((id) => getMediaKey("anime", id)),
        ...droppedMangaIds.map((id) => getMediaKey("manga", id)),
    ]);
    const adjacency = new Map<string, Set<string>>();
    const animeIds = new Set<number>();
    const mangaIds = new Set<number>();

    function addEdge(left: string, right: string) {
        if (!adjacency.has(left)) {
            adjacency.set(left, new Set());
        }

        if (!adjacency.has(right)) {
            adjacency.set(right, new Set());
        }

        adjacency.get(left)?.add(right);
        adjacency.get(right)?.add(left);
    }

    for (const relation of relations) {
        const fromEndpoints = [
            getEndpointKey("anime", relation.fromAnimeId),
            getEndpointKey("manga", relation.fromMangaId),
        ].filter(Boolean) as string[];
        const toEndpoints = [
            getEndpointKey("anime", relation.toAnimeId),
            getEndpointKey("manga", relation.toMangaId),
        ].filter(Boolean) as string[];

        for (const fromEndpoint of fromEndpoints) {
            for (const toEndpoint of toEndpoints) {
                addEdge(fromEndpoint, toEndpoint);
            }
        }
    }

    const visited = new Set<string>();
    const queue = [...droppedKeys];

    while (queue.length > 0) {
        const current = queue.shift();

        if (!current || visited.has(current)) {
            continue;
        }

        visited.add(current);

        for (const next of adjacency.get(current) ?? []) {
            if (!visited.has(next)) {
                queue.push(next);
            }
        }
    }

    for (const key of visited) {
        if (droppedKeys.has(key)) {
            continue;
        }

        const [type, rawId] = key.split(":");
        const id = Number(rawId);

        if (!Number.isInteger(id)) {
            continue;
        }

        if (type === "anime" && !droppedAnimeIdSet.has(id)) {
            animeIds.add(id);
        }

        if (type === "manga" && !droppedMangaIdSet.has(id)) {
            mangaIds.add(id);
        }
    }

    return {
        animeIds: [...animeIds],
        mangaIds: [...mangaIds],
        count: animeIds.size + mangaIds.size,
    };
}

export function getMissingPrerequisiteExclusions(
    relations: {
        fromAnimeId: number | null;
        fromMangaId: number | null;
        toAnimeId: number | null;
        toMangaId: number | null;
        relationType: string;
    }[],
    knownAnimeIds: number[],
    knownMangaIds: number[],
) {
    const knownKeys = new Set([
        ...knownAnimeIds.map((id) => getMediaKey("anime", id)),
        ...knownMangaIds.map((id) => getMediaKey("manga", id)),
    ]);
    const animeIds = new Set<number>();
    const mangaIds = new Set<number>();

    function addDependent(key: string) {
        if (knownKeys.has(key)) {
            return;
        }

        const [type, rawId] = key.split(":");
        const id = Number(rawId);

        if (!Number.isInteger(id)) {
            return;
        }

        if (type === "anime") {
            animeIds.add(id);
        }

        if (type === "manga") {
            mangaIds.add(id);
        }
    }

    for (const relation of relations) {
        const fromEndpoints = [
            getEndpointKey("anime", relation.fromAnimeId),
            getEndpointKey("manga", relation.fromMangaId),
        ].filter(Boolean) as string[];
        const toEndpoints = [
            getEndpointKey("anime", relation.toAnimeId),
            getEndpointKey("manga", relation.toMangaId),
        ].filter(Boolean) as string[];

        if (relation.relationType === "SEQUEL") {
            for (const prerequisite of fromEndpoints) {
                if (knownKeys.has(prerequisite)) {
                    continue;
                }

                for (const dependent of toEndpoints) {
                    addDependent(dependent);
                }
            }
        }

        if (relation.relationType === "PREQUEL") {
            for (const prerequisite of toEndpoints) {
                if (knownKeys.has(prerequisite)) {
                    continue;
                }

                for (const dependent of fromEndpoints) {
                    addDependent(dependent);
                }
            }
        }
    }

    return {
        animeIds: [...animeIds],
        mangaIds: [...mangaIds],
        count: animeIds.size + mangaIds.size,
    };
}
