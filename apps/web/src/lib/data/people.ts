import {prisma} from "@/lib/prisma";

const peopleInclude = {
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
        peopleId: "asc" as const,
    },
};

export async function getAnimePeople(animeId: number) {
    return prisma.anime.findUnique({
        where: {id: animeId},
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            staff: peopleInclude,
        },
    });
}

export async function getMangaPeople(mangaId: number) {
    return prisma.manga.findUnique({
        where: {id: mangaId},
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            staff: peopleInclude,
        },
    });
}

export async function getAllPeople() {
    return prisma.people.findMany({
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
                    animeWorks: true,
                    mangaWorks: true,
                    voiceRoles: true,
                },
            },
        },
    });
}

export async function getPeopleId(peopleId: number) {
    return prisma.people.findUnique({
        where: {id: peopleId},
        include: {
            aliases: {
                orderBy: {
                    id: "asc",
                },
            },
            voiceRoles: {
                include: {
                    character: {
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
            animeWorks: {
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
            mangaWorks: {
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
