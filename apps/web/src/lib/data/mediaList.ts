import {prisma} from "@/lib/prisma";

export function getUserAnimeListItem(userId: string, animeId: number) {
    return prisma.userAnimeList.findUnique({
        where: {
            userId_animeId: {
                userId,
                animeId,
            },
        },
        select: {
            status: true,
            episodes: true,
            score: true,
            note: true,
            createdAt: true,
            updatedAt: true,
        },
    });
}

export function getUserMangaListItem(userId: string, mangaId: number) {
    return prisma.userMangaList.findUnique({
        where: {
            userId_mangaId: {
                userId,
                mangaId,
            },
        },
        select: {
            status: true,
            volumes: true,
            chapters: true,
            score: true,
            note: true,
            createdAt: true,
            updatedAt: true,
        },
    });
}

export function getUserAnimeList(userId: string) {
    return prisma.userAnimeList.findMany({
        where: {
            userId,
        },
        orderBy: {
            updatedAt: "desc",
        },
        select: {
            animeId: true,
            status: true,
            episodes: true,
            score: true,
            note: true,
            updatedAt: true,
            anime: {
                select: {
                    titleUa: true,
                    titleRomaji: true,
                    titleEn: true,
                    imageUrl: true,
                    status: true,
                    kind: true,
                    episodes: true,
                    duration: true,
                    rating: true,
                    dateRelease: true,
                    genres: {
                        select: {
                            genreId: true,
                            genre: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                        },
                    },
                    studios: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
    });
}

export function getUserMangaList(userId: string) {
    return prisma.userMangaList.findMany({
        where: {
            userId,
        },
        orderBy: {
            updatedAt: "desc",
        },
        select: {
            mangaId: true,
            status: true,
            volumes: true,
            chapters: true,
            score: true,
            note: true,
            updatedAt: true,
            manga: {
                select: {
                    titleUa: true,
                    titleRomaji: true,
                    titleEn: true,
                    imageUrl: true,
                    status: true,
                    kind: true,
                    volumes: true,
                    chapters: true,
                    dateRelease: true,
                    genres: {
                        select: {
                            genreId: true,
                            genre: {
                                select: {
                                    id: true,
                                    name: true,
                                },
                            },
                        },
                    },
                    publishers: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                },
            },
        },
    });
}
