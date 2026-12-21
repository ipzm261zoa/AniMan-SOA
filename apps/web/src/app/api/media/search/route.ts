import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";
import {MediaRelationTargetType} from "@/types/form/mediaRelation";

type MediaEndpoint = {
    id: number;
    type: MediaRelationTargetType;
};

type MediaRelationEndpointRow = {
    fromAnimeId: number | null;
    fromMangaId: number | null;
    toAnimeId: number | null;
    toMangaId: number | null;
};

function isMediaType(value: string | null): value is MediaRelationTargetType {
    return value === "anime" || value === "manga";
}

function getMediaKey(type: MediaRelationTargetType, id: number) {
    return `${type}:${id}`;
}

function getEndpointKey(endpoint: MediaEndpoint) {
    return getMediaKey(endpoint.type, endpoint.id);
}

function getFromEndpoint(relation: MediaRelationEndpointRow): MediaEndpoint | null {
    if (relation.fromAnimeId) {
        return {id: relation.fromAnimeId, type: "anime"};
    }

    if (relation.fromMangaId) {
        return {id: relation.fromMangaId, type: "manga"};
    }

    return null;
}

function getToEndpoint(relation: MediaRelationEndpointRow): MediaEndpoint | null {
    if (relation.toAnimeId) {
        return {id: relation.toAnimeId, type: "anime"};
    }

    if (relation.toMangaId) {
        return {id: relation.toMangaId, type: "manga"};
    }

    return null;
}

function addUndirectedEdge(adjacency: Map<string, string[]>, fromKey: string, toKey: string) {
    adjacency.set(fromKey, [...(adjacency.get(fromKey) ?? []), toKey]);
    adjacency.set(toKey, [...(adjacency.get(toKey) ?? []), fromKey]);
}

function getConnectedKeys(adjacency: Map<string, string[]>, startKey: string) {
    const visited = new Set<string>();
    const queue = [startKey];

    while (queue.length > 0) {
        const currentKey = queue.shift();
        if (!currentKey || visited.has(currentKey)) continue;

        visited.add(currentKey);
        queue.push(...(adjacency.get(currentKey) ?? []));
    }

    visited.delete(startKey);
    return visited;
}

async function getDisabledRelationKeys(currentType: MediaRelationTargetType, currentId: number) {
    const currentKey = getMediaKey(currentType, currentId);
    const currentFromWhere = currentType === "anime" ? {fromAnimeId: currentId} : {fromMangaId: currentId};
    const currentToWhere = currentType === "anime" ? {toAnimeId: currentId} : {toMangaId: currentId};
    const endpointSelect = {
        fromAnimeId: true,
        fromMangaId: true,
        toAnimeId: true,
        toMangaId: true,
    } as const;
    const [chronologyRelations, directRelations] = await Promise.all([
        prisma.mediaRelation.findMany({
            where: {relationType: "SEQUEL"},
            select: endpointSelect,
        }),
        prisma.mediaRelation.findMany({
            where: {OR: [currentFromWhere, currentToWhere]},
            select: endpointSelect,
        }),
    ]);
    const chronologyAdjacency = new Map<string, string[]>();
    const directKeys = new Set<string>();

    for (const relation of chronologyRelations) {
        const from = getFromEndpoint(relation);
        const to = getToEndpoint(relation);
        if (!from || !to) continue;

        addUndirectedEdge(chronologyAdjacency, getEndpointKey(from), getEndpointKey(to));
    }

    for (const relation of directRelations) {
        const from = getFromEndpoint(relation);
        const to = getToEndpoint(relation);

        for (const endpoint of [from, to]) {
            if (!endpoint) continue;

            const key = getEndpointKey(endpoint);
            if (key !== currentKey) {
                directKeys.add(key);
            }
        }
    }

    return {
        chronologyKeys: getConnectedKeys(chronologyAdjacency, currentKey),
        directKeys,
    };
}

export async function GET(request: Request) {
    const {searchParams} = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const excludeType = isMediaType(searchParams.get("excludeType"))
        ? searchParams.get("excludeType") as MediaRelationTargetType
        : null;
    const excludeId = Number(searchParams.get("excludeId"));
    const hasCurrentMedia = Boolean(excludeType && Number.isInteger(excludeId) && excludeId > 0);

    if (query.length < 2) {
        return NextResponse.json({media: []});
    }

    const normalizedQuery = normalizeMediaTitle(query);
    const [anime, manga] = await Promise.all([
        prisma.anime.findMany({
            where: {
                ...(hasCurrentMedia && excludeType === "anime"
                    ? {NOT: {id: excludeId}}
                    : {}),
                OR: [
                    {titleUa: {contains: query, mode: "insensitive"}},
                    {titleRomaji: {contains: query, mode: "insensitive"}},
                    {titleEn: {contains: query, mode: "insensitive"}},
                    {titleJp: {contains: query, mode: "insensitive"}},
                    {normalizedTitle: {contains: normalizedQuery}},
                    {titleAliases: {some: {normalizedTitle: {contains: normalizedQuery}}}},
                ],
            },
            orderBy: {titleRomaji: "asc"},
            select: {
                id: true,
                titleUa: true,
                titleRomaji: true,
                titleEn: true,
                imageUrl: true,
                kind: true,
                dateRelease: true,
            },
            take: 8,
        }),
        prisma.manga.findMany({
            where: {
                ...(hasCurrentMedia && excludeType === "manga"
                    ? {NOT: {id: excludeId}}
                    : {}),
                OR: [
                    {titleUa: {contains: query, mode: "insensitive"}},
                    {titleRomaji: {contains: query, mode: "insensitive"}},
                    {titleEn: {contains: query, mode: "insensitive"}},
                    {titleJp: {contains: query, mode: "insensitive"}},
                    {normalizedTitle: {contains: normalizedQuery}},
                    {titleAliases: {some: {normalizedTitle: {contains: normalizedQuery}}}},
                ],
            },
            orderBy: {titleRomaji: "asc"},
            select: {
                id: true,
                titleUa: true,
                titleRomaji: true,
                titleEn: true,
                imageUrl: true,
                kind: true,
                dateRelease: true,
            },
            take: 8,
        }),
    ]);
    const media = [
        ...anime.map((item) => ({...item, type: "anime" as const})),
        ...manga.map((item) => ({...item, type: "manga" as const})),
    ].slice(0, 12);

    if (!hasCurrentMedia || !excludeType) {
        return NextResponse.json({media});
    }

    const {chronologyKeys, directKeys} = await getDisabledRelationKeys(excludeType, excludeId);

    return NextResponse.json({
        media: media.map((item) => {
            const key = getMediaKey(item.type, item.id);

            if (chronologyKeys.has(key)) {
                return {
                    ...item,
                    disabled: true,
                    disabledReason: "Вже у хронології",
                };
            }

            if (directKeys.has(key)) {
                return {
                    ...item,
                    disabled: true,
                    disabledReason: "Вже пов’язано",
                };
            }

            return {
                ...item,
                disabled: false,
                disabledReason: null,
            };
        }),
    });
}
