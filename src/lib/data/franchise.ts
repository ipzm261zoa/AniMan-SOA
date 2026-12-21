import {prisma} from "@/lib/prisma";
import {getPerspectiveRelationType, MEDIA_RELATION_TYPE_LABELS} from "@/lib/helpers/mediaRelations";
import {MediaRelationTargetType, MediaRelationTypeValue} from "@/types/form/mediaRelation";
import {animeCardSelect, mangaCardSelect} from "@/types/payloads";

export type FranchiseMediaNode = {
    id: number;
    type: MediaRelationTargetType;
    titleUa: string | null;
    titleRomaji: string;
    titleEn: string | null;
    imageUrl: string | null;
    kind: string;
    dateRelease: Date | null;
};

export type FranchiseRelation = {
    id: number;
    from: FranchiseMediaNode;
    to: FranchiseMediaNode;
    relationType: MediaRelationTypeValue;
    relationLabel: string;
    note: string | null;
};

export type FranchiseData = {
    current: FranchiseMediaNode;
    media: FranchiseMediaNode[];
    chronology: FranchiseMediaNode[][];
    relations: FranchiseRelation[];
};

type RelationRow = {
    id: number;
    relationType: string;
    note: string | null;
    fromAnime: Omit<FranchiseMediaNode, "type"> | null;
    fromManga: Omit<FranchiseMediaNode, "type"> | null;
    toAnime: Omit<FranchiseMediaNode, "type"> | null;
    toManga: Omit<FranchiseMediaNode, "type"> | null;
};

function getMediaKey(type: MediaRelationTargetType, id: number) {
    return `${type}:${id}`;
}

function getNodeKey(node: FranchiseMediaNode) {
    return getMediaKey(node.type, node.id);
}

function toAnimeNode(item: Omit<FranchiseMediaNode, "type">): FranchiseMediaNode {
    return {...item, type: "anime"};
}

function toMangaNode(item: Omit<FranchiseMediaNode, "type">): FranchiseMediaNode {
    return {...item, type: "manga"};
}

function getFromNode(relation: RelationRow) {
    if (relation.fromAnime) {
        return toAnimeNode(relation.fromAnime);
    }

    if (relation.fromManga) {
        return toMangaNode(relation.fromManga);
    }

    return null;
}

function getToNode(relation: RelationRow) {
    if (relation.toAnime) {
        return toAnimeNode(relation.toAnime);
    }

    if (relation.toManga) {
        return toMangaNode(relation.toManga);
    }

    return null;
}

function addUndirectedEdge(adjacency: Map<string, Set<string>>, leftKey: string, rightKey: string) {
    if (!adjacency.has(leftKey)) {
        adjacency.set(leftKey, new Set());
    }

    if (!adjacency.has(rightKey)) {
        adjacency.set(rightKey, new Set());
    }

    adjacency.get(leftKey)?.add(rightKey);
    adjacency.get(rightKey)?.add(leftKey);
}

function getConnectedKeys(adjacency: Map<string, Set<string>>, startKey: string) {
    const visited = new Set<string>();
    const queue = [startKey];

    while (queue.length > 0) {
        const currentKey = queue.shift();
        if (!currentKey || visited.has(currentKey)) continue;

        visited.add(currentKey);
        queue.push(...(adjacency.get(currentKey) ?? []));
    }

    return visited;
}

function sortMediaByDateAndTitle(left: FranchiseMediaNode, right: FranchiseMediaNode) {
    const leftDate = left.dateRelease?.getTime() ?? Number.MAX_SAFE_INTEGER;
    const rightDate = right.dateRelease?.getTime() ?? Number.MAX_SAFE_INTEGER;

    if (leftDate !== rightDate) {
        return leftDate - rightDate;
    }

    return left.titleRomaji.localeCompare(right.titleRomaji);
}

function buildChronology(
    media: FranchiseMediaNode[],
    sequelRelations: FranchiseRelation[],
) {
    const nodes = new Map(media.map((item) => [getNodeKey(item), item]));
    const outgoing = new Map<string, string>();
    const incoming = new Set<string>();

    for (const relation of sequelRelations) {
        const fromKey = getNodeKey(relation.from);
        const toKey = getNodeKey(relation.to);

        if (!outgoing.has(fromKey)) {
            outgoing.set(fromKey, toKey);
            incoming.add(toKey);
        }
    }

    const startKeys = [...nodes.keys()]
        .filter((key) => outgoing.has(key) && !incoming.has(key))
        .sort((left, right) => sortMediaByDateAndTitle(nodes.get(left)!, nodes.get(right)!));
    const used = new Set<string>();
    const chains: FranchiseMediaNode[][] = [];

    for (const startKey of startKeys) {
        const chain: FranchiseMediaNode[] = [];
        let currentKey: string | undefined = startKey;

        while (currentKey && !used.has(currentKey)) {
            const node = nodes.get(currentKey);
            if (!node) break;

            chain.push(node);
            used.add(currentKey);
            currentKey = outgoing.get(currentKey);
        }

        if (chain.length > 1) {
            chains.push(chain);
        }
    }

    for (const relation of sequelRelations) {
        const fromKey = getNodeKey(relation.from);
        const toKey = getNodeKey(relation.to);

        if (!used.has(fromKey) && !used.has(toKey)) {
            chains.push([relation.from, relation.to]);
            used.add(fromKey);
            used.add(toKey);
        }
    }

    return chains;
}

export async function getFranchiseData(
    type: MediaRelationTargetType,
    id: number,
): Promise<FranchiseData | null> {
    const currentRaw = type === "anime"
        ? await prisma.anime.findUnique({where: {id}, select: animeCardSelect})
        : await prisma.manga.findUnique({where: {id}, select: mangaCardSelect});

    if (!currentRaw) {
        return null;
    }

    const current = type === "anime"
        ? toAnimeNode(currentRaw)
        : toMangaNode(currentRaw);
    const rows = await prisma.mediaRelation.findMany({
        include: {
            fromAnime: {select: animeCardSelect},
            fromManga: {select: mangaCardSelect},
            toAnime: {select: animeCardSelect},
            toManga: {select: mangaCardSelect},
        },
        orderBy: [
            {sortOrder: "asc"},
            {id: "asc"},
        ],
    });
    const allMedia = new Map<string, FranchiseMediaNode>([[getNodeKey(current), current]]);
    const adjacency = new Map<string, Set<string>>();
    const preparedRelations: FranchiseRelation[] = [];

    for (const row of rows) {
        const from = getFromNode(row);
        const to = getToNode(row);
        if (!from || !to) continue;

        const fromKey = getNodeKey(from);
        const toKey = getNodeKey(to);
        allMedia.set(fromKey, from);
        allMedia.set(toKey, to);
        addUndirectedEdge(adjacency, fromKey, toKey);

        const relationType = getPerspectiveRelationType(row.relationType, false);
        preparedRelations.push({
            id: row.id,
            from,
            to,
            relationType,
            relationLabel: MEDIA_RELATION_TYPE_LABELS[relationType],
            note: row.note,
        });
    }

    const franchiseKeys = getConnectedKeys(adjacency, getNodeKey(current));
    franchiseKeys.add(getNodeKey(current));

    const media = [...franchiseKeys]
        .map((key) => allMedia.get(key))
        .filter((item): item is FranchiseMediaNode => Boolean(item))
        .sort(sortMediaByDateAndTitle);
    const relations = preparedRelations.filter((relation) => (
        franchiseKeys.has(getNodeKey(relation.from)) && franchiseKeys.has(getNodeKey(relation.to))
    ));
    const chronology = buildChronology(
        media,
        relations.filter((relation) => relation.relationType === "SEQUEL"),
    );

    return {
        current,
        media,
        chronology,
        relations,
    };
}
