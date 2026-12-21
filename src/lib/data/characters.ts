import {prisma} from "@/lib/prisma";

const characterInclude = {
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
        characterId: "asc" as const,
    },
} as const;

export async function getAnimeCharacters(animeId: number) {
    return prisma.anime.findUnique({
        where: {id: animeId},
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            characters: characterInclude,
        },
    });
}

export async function getMangaCharacters(mangaId: number) {
    return prisma.manga.findUnique({
        where: {id: mangaId},
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            characters: characterInclude,
        },
    });
}

export async function getAllCharacters() {
    return prisma.characters.findMany({
        orderBy: {
            nameEn: "asc",
        },
        select: {
            id: true,
            nameUa: true,
            nameEn: true,
            nameJp: true,
            imageUrl: true,
            _count: {
                select: {
                    animes: true,
                    mangas: true,
                },
            },
        },
    });
}

export async function getCharacterId(characterId: number) {
    return prisma.characters.findUnique({
        where: {id: characterId},
        include: {
            aliases: {
                orderBy: {
                    id: "asc",
                },
            },
            voices: {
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
                    id: "asc",
                },
            },
            animes: {
                include: {
                    anime: {
                        select: {
                            id: true,
                            titleUa: true,
                            titleRomaji: true,
                            imageUrl: true,
                            kind: true,
                            dateRelease: true,
                        },
                    },
                },
                orderBy: {
                    animeId: "asc",
                },
            },
            mangas: {
                include: {
                    manga: {
                        select: {
                            id: true,
                            titleUa: true,
                            titleRomaji: true,
                            imageUrl: true,
                            kind: true,
                            dateRelease: true,
                        },
                    },
                },
                orderBy: {
                    mangaId: "asc",
                },
            },
        },
    });
}
