import {Prisma} from "@/generated/prisma/client";
import {prisma} from "@/lib/prisma";
import {
    buildMangaOrderBy,
    buildMangaWhere,
    isComputedCatalogSort,
    resolveCatalogPage,
    sortMangaCatalogItems,
} from "@/lib/helpers/catalog";
import type {CatalogFilters, CatalogPage, CatalogPagination} from "@/lib/helpers/catalog";
import {MANGA_KIND_OPTIONS, MANGA_STATUS_OPTIONS} from "@/lib/media/options";
import {MangaCard, animeCardSelect, mangaCardSelect, MangaFull} from "@/types/payloads";

const mangaCardInclude = {
    publishers: true,
    genres: {
        select: {
            genre: {
                select: {
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.MangaInclude;

const mangaCardScoredInclude = {
    ...mangaCardInclude,
    userMangaLists: {
        select: {
            score: true,
        },
    },
    reviews: {
        select: {
            score: true,
        },
    },
} satisfies Prisma.MangaInclude;

type MangaCardRow = Prisma.MangaGetPayload<{include: typeof mangaCardInclude}>;

function toMangaCard(m: MangaCardRow): MangaCard {
    return {
        id: m.id,
        titleUa: m.titleUa ?? null,
        titleRomaji: m.titleRomaji,
        titleEn: m.titleEn ?? null,
        imageUrl: m.imageUrl ?? null,
        kind: m.kind,
        chapters: m.chapters,
        volumes: m.volumes,
        status: m.status,
        dateRelease: m.dateRelease ?? null,
        publishers: m.publishers ? {name: m.publishers.name ?? null} : null,
        genres: m.genres.map((g) => ({genre: {name: g.genre.name}})),
    };
}

export async function getAllManga(filters?: CatalogFilters, userId?: string | null): Promise<MangaCard[]> {
    const raw = await prisma.manga.findMany({
        include: mangaCardScoredInclude,
        where: filters ? buildMangaWhere(filters, userId) : undefined,
        orderBy: filters ? buildMangaOrderBy(filters.sort) : {dateRelease: 'desc'},
    });
    const sorted = filters ? sortMangaCatalogItems(raw, filters.sort) : raw;

    return sorted.map(toMangaCard);
}

export async function getMangaCatalogPage(
    filters: CatalogFilters,
    pagination: CatalogPagination,
    userId?: string | null,
): Promise<CatalogPage<MangaCard>> {
    const where = buildMangaWhere(filters, userId);

    // rating-desc / random depend on list+review scores computed in JS, so the filtered set is
    // fetched, sorted, then sliced. Database-sortable modes use count + skip + take.
    if (isComputedCatalogSort(filters.sort)) {
        const raw = await prisma.manga.findMany({
            include: mangaCardScoredInclude,
            where,
            orderBy: buildMangaOrderBy(filters.sort),
        });
        const sorted = sortMangaCatalogItems(raw, filters.sort);
        const total = sorted.length;
        const {page, perPage, totalPages} = resolveCatalogPage(pagination, total);
        const start = (page - 1) * perPage;
        const items = sorted.slice(start, start + perPage).map(toMangaCard);

        return {items, total, page, perPage, totalPages};
    }

    const total = await prisma.manga.count({where});
    const {page, perPage, totalPages} = resolveCatalogPage(pagination, total);
    const raw = await prisma.manga.findMany({
        include: mangaCardInclude,
        where,
        orderBy: buildMangaOrderBy(filters.sort),
        skip: (page - 1) * perPage,
        take: perPage,
    });

    return {items: raw.map(toMangaCard), total, page, perPage, totalPages};
}

export async function getMangaCatalogOptions() {
    const [genres, publishers] = await Promise.all([
        prisma.genre.findMany({orderBy: {name: "asc"}, select: {id: true, name: true}}),
        prisma.publishers.findMany({orderBy: {name: "asc"}, select: {id: true, name: true}}),
    ]);

    return {
        statuses: MANGA_STATUS_OPTIONS.map((item) => item.value),
        kinds: MANGA_KIND_OPTIONS.map((item) => item.value),
        genres,
        publishers,
    };
}

export async function getMangaId(mangaId: number): Promise<MangaFull | null> {
    const m = await prisma.manga.findUnique({
        where: { id: mangaId},
        include: {
            publishers: true,
            genres: {
                include: {
                    genre: true
                }
            },
            titleAliases: {
                where: {
                    source: "manual_alt",
                },
                orderBy: {
                    id: "asc",
                },
                select: {
                    id: true,
                    title: true,
                },
            },
            characters: {
                include: {
                    character: {
                        select: {
                            id: true,
                            nameUa: true,
                            nameEn: true,
                            nameJp: true,
                            imageUrl: true,
                            voices: {
                                select: {
                                    id: true,
                                    language: true,
                                    people: {
                                        select: {
                                            id: true,
                                            nameUa: true,
                                            nameEn: true,
                                            nameJp: true,
                                            imageUrl: true,
                                        },
                                    },
                                },
                                orderBy: {
                                    id: "asc",
                                },
                            },
                        },
                    },
                },
                orderBy: {
                    characterId: "asc",
                },
            },
            staff: {
                include: {
                    people: {
                        select: {
                            id: true,
                            nameUa: true,
                            nameEn: true,
                            nameJp: true,
                            imageUrl: true,
                        },
                    },
                },
                orderBy: {
                    peopleId: "asc",
                },
            },
            relationsFrom: {
                include: {
                    toAnime: {select: animeCardSelect},
                    toManga: {select: mangaCardSelect},
                },
                orderBy: [
                    {sortOrder: "asc"},
                    {id: "asc"},
                ],
            },
            relationsTo: {
                include: {
                    fromAnime: {select: animeCardSelect},
                    fromManga: {select: mangaCardSelect},
                },
                orderBy: [
                    {sortOrder: "asc"},
                    {id: "asc"},
                ],
            },
        },
    });

    if (!m) return null;

    return {
        id: m.id,
        titleUa: m.titleUa ?? null,
        titleRomaji: m.titleRomaji,
        titleEn: m.titleEn ?? null,
        titleJp: m.titleJp ?? null,
        normalizedTitle: m.normalizedTitle,
        imageUrl: m.imageUrl ?? null,
        description: m.description ?? null,
        kind: m.kind,
        status: m.status,
        volumes: m.volumes,
        chapters: m.chapters,
        dateRelease: m.dateRelease ?? null,
        publisherId: m.publisherId,

        createdAt: m.createdAt,
        updatedAt: m.updatedAt,

        publishers: m.publishers
            ? {
                id: m.publishers.id,
                name: m.publishers.name ?? null
            } : null,

        genres: m.genres.map(g => ({
            mangaId: g.mangaId,
            genreId: g.genreId,
            genre: {
                id: g.genre.id,
                name: g.genre.name,
                nameEn: g.genre.nameEn,
                description: g.genre.description,
            },
        })),
        titleAliases: m.titleAliases,
        characters: m.characters,
        staff: m.staff,
        relationsFrom: m.relationsFrom,
        relationsTo: m.relationsTo,
    }
}
