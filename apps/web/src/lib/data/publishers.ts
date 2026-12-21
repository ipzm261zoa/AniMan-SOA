import {MANGA_KIND_OPTIONS, MANGA_STATUS_OPTIONS} from "@/lib/media/options";
import {prisma} from "@/lib/prisma";

type ScoredManga = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    imageUrl: string | null;
    userMangaLists: Array<{ score: number | null }>;
    reviews: Array<{ score: number | null }>;
};

function getAverageScore(item: ScoredManga) {
    const scores = [
        ...item.userMangaLists.map((listItem) => listItem.score),
        ...item.reviews.map((review) => review.score),
    ].filter((score): score is number => typeof score === "number");

    if (scores.length === 0) {
        return null;
    }

    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function toRankedManga(mangas: ScoredManga[]) {
    const prepared = mangas.map((manga) => ({
        id: manga.id,
        titleUa: manga.titleUa,
        titleRomaji: manga.titleRomaji,
        imageUrl: manga.imageUrl,
        averageScore: getAverageScore(manga),
        listCount: manga.userMangaLists.length,
    }));

    const posters = [...prepared]
        .sort((a, b) => b.listCount - a.listCount || (b.averageScore ?? 0) - (a.averageScore ?? 0))
        .slice(0, 7)
        .map(({id, imageUrl, titleUa, titleRomaji}) => ({id, imageUrl, titleUa, titleRomaji}));

    return {
        activityCount: prepared.reduce((sum, manga) => sum + manga.listCount, 0),
        posters,
    };
}

export async function getAllPublishers(query?: string) {
    const trimmed = query?.trim();
    const publishers = await prisma.publishers.findMany({
        where: trimmed ? {name: {contains: trimmed, mode: "insensitive"}} : undefined,
        orderBy: {name: "asc"},
        select: {
            id: true,
            name: true,
            mangas: {
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                    imageUrl: true,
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
                },
            },
            _count: {
                select: {
                    mangas: true,
                },
            },
        },
    });

    return publishers.map(({mangas, ...publisher}) => ({
        ...publisher,
        ...toRankedManga(mangas),
    }));
}

export async function getPublisherById(publisherId: number) {
    return prisma.publishers.findUnique({
        where: {id: publisherId},
        select: {
            id: true,
            name: true,
            description: true,
            links: true,
            _count: {
                select: {
                    mangas: true,
                },
            },
        },
    });
}

export async function getPublisherMangaCatalogOptions(publisherId: number) {
    void publisherId;

    const genres = await prisma.genre.findMany({
        orderBy: {name: "asc"},
        select: {
            id: true,
            name: true,
        },
    });

    return {
        statuses: MANGA_STATUS_OPTIONS.map((item) => item.value),
        kinds: MANGA_KIND_OPTIONS.map((item) => item.value),
        genres,
    };
}
