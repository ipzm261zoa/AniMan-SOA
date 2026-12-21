import {prisma} from "@/lib/prisma";
import {
    getMediaRelationConflictIgnoreWhere,
    toMediaRelationCreateData,
    toMediaRelationRelations,
} from "@/lib/helpers/mediaRelations";
import {MediaRelationTargetType} from "@/types/form/mediaRelation";

type MediaRelationSource = {
    id: number;
    type: MediaRelationTargetType;
};

type MediaRelationCreateData = ReturnType<typeof toMediaRelationCreateData>[number];
type MediaEndpoint = {
    id: number;
    type: MediaRelationTargetType;
};

const CHRONOLOGY_CONFLICT_MESSAGE = "Цей твір вже має хронологічний зв’язок. Для передісторії/продовження зберігається тільки прямий сусідній ланцюг.";
const CHAIN_DIRECT_RELATION_MESSAGE = "Між творами одного хронологічного ланцюга не потрібно створювати додатковий прямий зв’язок. Вони мають відображатися через хронологію або франшизу.";

function getFromEndpointWhere(data: MediaRelationCreateData) {
    return data.fromAnimeId
        ? {fromAnimeId: data.fromAnimeId}
        : {fromMangaId: data.fromMangaId};
}

function getToEndpointWhere(data: MediaRelationCreateData) {
    return data.toAnimeId
        ? {toAnimeId: data.toAnimeId}
        : {toMangaId: data.toMangaId};
}

function getTargetIncomingWhere(targetType: MediaRelationTargetType, targetId: number) {
    return targetType === "anime"
        ? {toAnimeId: targetId}
        : {toMangaId: targetId};
}

function getTargetOutgoingWhere(targetType: MediaRelationTargetType, targetId: number) {
    return targetType === "anime"
        ? {fromAnimeId: targetId}
        : {fromMangaId: targetId};
}

function getEndpointKey(endpoint: MediaEndpoint) {
    return `${endpoint.type}:${endpoint.id}`;
}

function getFromEndpoint(data: MediaRelationCreateData): MediaEndpoint {
    return data.fromAnimeId
        ? {id: data.fromAnimeId, type: "anime"}
        : {id: data.fromMangaId as number, type: "manga"};
}

function getToEndpoint(data: MediaRelationCreateData): MediaEndpoint {
    return data.toAnimeId
        ? {id: data.toAnimeId, type: "anime"}
        : {id: data.toMangaId as number, type: "manga"};
}

function hasSameEndpoints(left: MediaRelationCreateData, right: MediaRelationCreateData) {
    return getEndpointKey(getFromEndpoint(left)) === getEndpointKey(getFromEndpoint(right))
        && getEndpointKey(getToEndpoint(left)) === getEndpointKey(getToEndpoint(right));
}

function cloneAdjacency(adjacency: Map<string, string[]>) {
    return new Map([...adjacency.entries()].map(([key, value]) => [key, [...value]]));
}

function addSequelToAdjacency(adjacency: Map<string, string[]>, relation: MediaRelationCreateData) {
    const fromKey = getEndpointKey(getFromEndpoint(relation));
    const toKey = getEndpointKey(getToEndpoint(relation));
    adjacency.set(fromKey, [...(adjacency.get(fromKey) ?? []), toKey]);
}

function hasPath(adjacency: Map<string, string[]>, startKey: string, endKey: string) {
    const visited = new Set<string>();
    const queue = [startKey];

    while (queue.length > 0) {
        const currentKey = queue.shift();
        if (!currentKey || visited.has(currentKey)) continue;
        if (currentKey === endKey) return true;

        visited.add(currentKey);
        queue.push(...(adjacency.get(currentKey) ?? []));
    }

    return false;
}

async function getSequelAdjacency(ignoreSource?: MediaRelationSource) {
    const relations = await prisma.mediaRelation.findMany({
        where: {
            relationType: "SEQUEL",
            ...(ignoreSource ? getMediaRelationConflictIgnoreWhere(ignoreSource) : {}),
        },
        select: {
            fromAnimeId: true,
            fromMangaId: true,
            toAnimeId: true,
            toMangaId: true,
        },
    });
    const adjacency = new Map<string, string[]>();

    for (const relation of relations) {
        const from = relation.fromAnimeId
            ? {id: relation.fromAnimeId, type: "anime" as const}
            : relation.fromMangaId
                ? {id: relation.fromMangaId, type: "manga" as const}
                : null;
        const to = relation.toAnimeId
            ? {id: relation.toAnimeId, type: "anime" as const}
            : relation.toMangaId
                ? {id: relation.toMangaId, type: "manga" as const}
                : null;

        if (!from || !to) continue;

        const fromKey = getEndpointKey(from);
        const toKey = getEndpointKey(to);
        adjacency.set(fromKey, [...(adjacency.get(fromKey) ?? []), toKey]);
    }

    return adjacency;
}

export async function validateNewMediaRelationConflicts(
    relations: ReturnType<typeof toMediaRelationRelations>,
) {
    for (const relation of relations) {
        if (relation.relationType !== "SEQUEL" && relation.relationType !== "PREQUEL") {
            continue;
        }

        const conflict = await prisma.mediaRelation.findFirst({
            where: {
                relationType: "SEQUEL",
                ...(relation.relationType === "SEQUEL"
                    ? getTargetIncomingWhere(relation.targetType, relation.targetId)
                    : getTargetOutgoingWhere(relation.targetType, relation.targetId)),
            },
            select: {id: true},
        });

        if (conflict) {
            return CHRONOLOGY_CONFLICT_MESSAGE;
        }
    }

    return null;
}

export async function validateExistingMediaRelationConflicts(
    source: MediaRelationSource,
    relations: ReturnType<typeof toMediaRelationRelations>,
) {
    const createData = toMediaRelationCreateData(source, relations);
    const ignoreCurrentMedia = getMediaRelationConflictIgnoreWhere(source);
    const existingAdjacency = await getSequelAdjacency(source);
    const selectedSequels = createData.filter((item) => item.relationType === "SEQUEL");

    for (const relation of createData) {
        const adjacency = cloneAdjacency(existingAdjacency);
        const fromKey = getEndpointKey(getFromEndpoint(relation));
        const toKey = getEndpointKey(getToEndpoint(relation));

        for (const selectedSequel of selectedSequels) {
            if (hasSameEndpoints(selectedSequel, relation)) continue;
            addSequelToAdjacency(adjacency, selectedSequel);
        }

        if (hasPath(adjacency, fromKey, toKey) || hasPath(adjacency, toKey, fromKey)) {
            return relation.relationType === "SEQUEL"
                ? CHRONOLOGY_CONFLICT_MESSAGE
                : CHAIN_DIRECT_RELATION_MESSAGE;
        }

        if (relation.relationType !== "SEQUEL") {
            continue;
        }

        const [fromConflict, toConflict] = await Promise.all([
            prisma.mediaRelation.findFirst({
                where: {
                    relationType: "SEQUEL",
                    ...getFromEndpointWhere(relation),
                    ...ignoreCurrentMedia,
                },
                select: {id: true},
            }),
            prisma.mediaRelation.findFirst({
                where: {
                    relationType: "SEQUEL",
                    ...getToEndpointWhere(relation),
                    ...ignoreCurrentMedia,
                },
                select: {id: true},
            }),
        ]);

        if (fromConflict || toConflict) {
            return CHRONOLOGY_CONFLICT_MESSAGE;
        }
    }

    return null;
}
