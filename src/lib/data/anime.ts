import {Prisma} from "@/generated/prisma/client";
import {prisma} from "@/lib/prisma";
import {
    buildAnimeOrderBy,
    buildAnimeWhere,
    isComputedCatalogSort,
    resolveCatalogPage,
    sortAnimeCatalogItems,
} from "@/lib/helpers/catalog";
import type {CatalogFilters, CatalogPage, CatalogPagination} from "@/lib/helpers/catalog";
import {ANIME_KIND_OPTIONS, ANIME_RATING_OPTIONS, ANIME_STATUS_OPTIONS} from "@/lib/media/options";
import {AnimeCard, AnimeFull, animeCardSelect, mangaCardSelect} from "@/types/payloads";

const animeCardInclude = {
    studios: true,
    genres: {
        select: {
            genre: {
                select: {
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.AnimeInclude;

const animeCardScoredInclude = {
    ...animeCardInclude,
    userAnimeLists: {
        select: {
            score: true,
        },
    },
    reviews: {
        select: {
            score: true,
        },
    },
} satisfies Prisma.AnimeInclude;

type AnimeCardRow = Prisma.AnimeGetPayload<{include: typeof animeCardInclude}>;

function toAnimeCard(a: AnimeCardRow): AnimeCard {
    return {
        id: a.id,
        titleUa: a.titleUa ?? null,
        titleRomaji: a.titleRomaji,
        titleEn: a.titleEn ?? null,
        imageUrl: a.imageUrl ?? null,
        kind: a.kind,
        episodes: a.episodes,
        duration: a.duration,
        rating: a.rating,
        status: a.status,
        dateRelease: a.dateRelease ?? null,
        studios: a.studios ? {name: a.studios.name ?? null} : null,
        genres: a.genres.map((g) => ({genre: {name: g.genre.name}})),
    };
}

export async function getAllAnime(filters?: CatalogFilters, userId?: string | null): Promise<AnimeCard[]> {
    const raw = await prisma.anime.findMany({
        include: animeCardScoredInclude,
        where: filters ? buildAnimeWhere(filters, userId) : undefined,
        orderBy: filters ? buildAnimeOrderBy(filters.sort) : {dateRelease: 'desc'},
    });
    const sorted = filters ? sortAnimeCatalogItems(raw, filters.sort) : raw;

    return sorted.map(toAnimeCard);
}

export async function getAnimeCatalogPage(
    filters: CatalogFilters,
    pagination: CatalogPagination,
    userId?: string | null,
): Promise<CatalogPage<AnimeCard>> {
    const where = buildAnimeWhere(filters, userId);

    // rating-desc / random depend on list+review scores computed in JS, so the filtered set is
    // fetched, sorted, then sliced. Database-sortable modes use count + skip + take.
    if (isComputedCatalogSort(filters.sort)) {
        const raw = await prisma.anime.findMany({
            include: animeCardScoredInclude,
            where,
            orderBy: buildAnimeOrderBy(filters.sort),
        });
        const sorted = sortAnimeCatalogItems(raw, filters.sort);
        const total = sorted.length;
        const {page, perPage, totalPages} = resolveCatalogPage(pagination, total);
        const start = (page - 1) * perPage;
        const items = sorted.slice(start, start + perPage).map(toAnimeCard);

        return {items, total, page, perPage, totalPages};
    }

    const total = await prisma.anime.count({where});
    const {page, perPage, totalPages} = resolveCatalogPage(pagination, total);
    const raw = await prisma.anime.findMany({
        include: animeCardInclude,
        where,
        orderBy: buildAnimeOrderBy(filters.sort),
        skip: (page - 1) * perPage,
        take: perPage,
    });

    return {items: raw.map(toAnimeCard), total, page, perPage, totalPages};
}

export async function getAnimeCatalogOptions() {
    const [genres, studios] = await Promise.all([
        prisma.genre.findMany({orderBy: {name: "asc"}, select: {id: true, name: true}}),
        prisma.studios.findMany({orderBy: {name: "asc"}, select: {id: true, name: true}}),
    ]);

    return {
        statuses: ANIME_STATUS_OPTIONS.map((item) => item.value),
        kinds: ANIME_KIND_OPTIONS.map((item) => item.value),
        ratings: ANIME_RATING_OPTIONS.map((item) => item.value),
        genres,
        studios,
    };
}

export async function getAnimeId(animeId: number): Promise<AnimeFull | null> {
    const a = await prisma.anime.findUnique({
        where: { id: animeId},
        include: {
            studios: true,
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

    if (!a) return null;

    return {
        id: a.id,
        titleUa: a.titleUa ?? null,
        titleRomaji: a.titleRomaji,
        titleEn: a.titleEn ?? null,
        titleJp: a.titleJp ?? null,
        normalizedTitle: a.normalizedTitle,
        imageUrl: a.imageUrl ?? null,
        description: a.description ?? null,
        kind: a.kind,
        status: a.status,
        episodes: a.episodes,
        rating: a.rating,
        duration: a.duration,
        dateRelease: a.dateRelease ?? null,
        studioId: a.studioId,
        anilistId: a.anilistId,

        createdAt: a.createdAt,
        updatedAt: a.updatedAt,

        studios: a.studios
            ? {
                id: a.studios.id,
                logoUrl: a.studios.logoUrl ?? null,
                name: a.studios.name ?? null
            } : null,
        genres: a.genres.map(g => ({
            animeId: g.animeId,
            genreId: g.genreId,
            genre: {
                id: g.genre.id,
                name: g.genre.name,
                nameEn: g.genre.nameEn,
                description: g.genre.description,
            },
        })),
        titleAliases: a.titleAliases,
        characters: a.characters,
        staff: a.staff,
        relationsFrom: a.relationsFrom,
        relationsTo: a.relationsTo,
    }
}
