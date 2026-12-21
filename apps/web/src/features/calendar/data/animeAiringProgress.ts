import {prisma} from "@/lib/prisma";

export type AnimeAiringProgress = {
    // Скільки серій уже вийшло (на основі найближчої майбутньої: її номер − 1). null — невідомо.
    airedCount: number | null;
    // Наступна серія, що ще не вийшла (найближча airingAt > now).
    nextEpisode: {episode: number; airingAt: Date} | null;
};

export async function getAnimeAiringProgress(animeId: number, now: Date): Promise<AnimeAiringProgress> {
    const next = await prisma.airingEpisode.findFirst({
        where: {animeId, airingAt: {gt: now}},
        orderBy: {airingAt: "asc"},
        select: {episode: true, airingAt: true},
    });

    return {
        airedCount: next ? next.episode - 1 : null,
        nextEpisode: next,
    };
}
