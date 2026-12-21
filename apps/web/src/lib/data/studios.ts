import {ANIME_KIND_OPTIONS, ANIME_RATING_OPTIONS, ANIME_STATUS_OPTIONS} from "@/lib/media/options";
import {prisma} from "@/lib/prisma";

type ScoredAnime = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    imageUrl: string | null;
    userAnimeLists: Array<{ score: number | null }>;
    reviews: Array<{ score: number | null }>;
};

function getAverageScore(item: ScoredAnime) {
    const scores = [
        ...item.userAnimeLists.map((listItem) => listItem.score),
        ...item.reviews.map((review) => review.score),
    ].filter((score): score is number => typeof score === "number");

    if (scores.length === 0) {
        return null;
    }

    return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

function toRankedAnime(animes: ScoredAnime[]) {
    const prepared = animes.map((anime) => ({
        id: anime.id,
        titleUa: anime.titleUa,
        titleRomaji: anime.titleRomaji,
        imageUrl: anime.imageUrl,
        averageScore: getAverageScore(anime),
        listCount: anime.userAnimeLists.length,
    }));

    const posters = [...prepared]
        .sort((a, b) => b.listCount - a.listCount || (b.averageScore ?? 0) - (a.averageScore ?? 0))
        .slice(0, 7)
        .map(({id, imageUrl, titleUa, titleRomaji}) => ({id, imageUrl, titleUa, titleRomaji}));

    return {
        activityCount: prepared.reduce((sum, anime) => sum + anime.listCount, 0),
        posters,
    };
}

export async function getAllStudios(query?: string) {
    const trimmed = query?.trim();
    const studios = await prisma.studios.findMany({
        where: trimmed ? {name: {contains: trimmed, mode: "insensitive"}} : undefined,
        orderBy: {name: "asc"},
        select: {
            id: true,
            name: true,
            logoUrl: true,
            animes: {
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                    imageUrl: true,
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
                },
            },
            _count: {
                select: {
                    animes: true,
                },
            },
        },
    });

    return studios.map(({animes, ...studio}) => ({
        ...studio,
        ...toRankedAnime(animes),
    }));
}

export async function getStudioById(studioId: number) {
    return prisma.studios.findUnique({
        where: {id: studioId},
        select: {
            id: true,
            name: true,
            logoUrl: true,
            description: true,
            links: true,
            _count: {
                select: {
                    animes: true,
                },
            },
        },
    });
}

export async function getStudioAnimeCatalogOptions(studioId: number) {
    void studioId;

    const genres = await prisma.genre.findMany({
        orderBy: {name: "asc"},
        select: {
            id: true,
            name: true,
        },
    });

    return {
        statuses: ANIME_STATUS_OPTIONS.map((item) => item.value),
        kinds: ANIME_KIND_OPTIONS.map((item) => item.value),
        ratings: ANIME_RATING_OPTIONS.map((item) => item.value),
        genres,
    };
}
