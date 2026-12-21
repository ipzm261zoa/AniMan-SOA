import { Prisma } from "@/generated/prisma/client";

export const animeCardSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    titleEn: true,
    imageUrl: true,
    kind: true,
    episodes: true,
    duration: true,
    rating: true,
    status: true,
    dateRelease: true,
    studios: {
        select: {
            name: true,
        },
    },
    genres: {
        select: {
            genre: {
                select: {
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.AnimeSelect;

export const mangaCardSelect = {
    id: true,
    titleUa: true,
    titleRomaji: true,
    titleEn: true,
    imageUrl: true,
    kind: true,
    chapters: true,
    volumes: true,
    status: true,
    dateRelease: true,
    publishers: {
        select: {
            name: true,
        },
    },
    genres: {
        select: {
            genre: {
                select: {
                    name: true,
                },
            },
        },
    },
} satisfies Prisma.MangaSelect;

export const animeFullInclude = {
    studios: {
        select: {
            id: true,
            name: true,
            logoUrl: true,
        },
    },
    genres: {
        include: {
            genre: true,
        },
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
            toAnime: {
                select: animeCardSelect,
            },
            toManga: {
                select: mangaCardSelect,
            },
        },
        orderBy: [
            {sortOrder: "asc"},
            {id: "asc"},
        ],
    },
    relationsTo: {
        include: {
            fromAnime: {
                select: animeCardSelect,
            },
            fromManga: {
                select: mangaCardSelect,
            },
        },
        orderBy: [
            {sortOrder: "asc"},
            {id: "asc"},
        ],
    },
} satisfies Prisma.AnimeInclude;

export const mangaFullInclude = {
    publishers: {
        select: {
            id: true,
            name: true,
        },
    },
    genres: {
        include: {
            genre: true,
        },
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
            toAnime: {
                select: animeCardSelect,
            },
            toManga: {
                select: mangaCardSelect,
            },
        },
        orderBy: [
            {sortOrder: "asc"},
            {id: "asc"},
        ],
    },
    relationsTo: {
        include: {
            fromAnime: {
                select: animeCardSelect,
            },
            fromManga: {
                select: mangaCardSelect,
            },
        },
        orderBy: [
            {sortOrder: "asc"},
            {id: "asc"},
        ],
    },
} satisfies Prisma.MangaInclude;


export type AnimeFull = Prisma.AnimeGetPayload<{
    include: typeof animeFullInclude;
}>;

export type MangaFull = Prisma.MangaGetPayload<{
    include: typeof mangaFullInclude;
}>;


export type AnimeCard = Prisma.AnimeGetPayload<{
    select: typeof animeCardSelect;
}>;

export type MangaCard = Prisma.MangaGetPayload<{
    select: typeof mangaCardSelect;
}>;
