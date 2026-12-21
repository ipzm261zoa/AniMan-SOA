import {prisma} from "@/lib/prisma";
import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";
import {scoreMediaCandidate, sortMediaUnificationResults} from "@/lib/media-unification/score";
import type {
    MediaUnificationCandidate,
    MediaUnificationInput,
    MediaUnificationResult,
} from "@/lib/media-unification/types";

function toPositiveNumber(value: unknown) {
    const number = Number(value);

    return Number.isInteger(number) && number > 0 ? number : null;
}

function normalizeInput(input: MediaUnificationInput): MediaUnificationInput {
    return {
        ...input,
        excludeId: toPositiveNumber(input.excludeId),
        episodes: toPositiveNumber(input.episodes),
        duration: toPositiveNumber(input.duration),
        studioId: toPositiveNumber(input.studioId),
        chapters: toPositiveNumber(input.chapters),
        volumes: toPositiveNumber(input.volumes),
        publisherId: toPositiveNumber(input.publisherId),
        kind: input.kind?.trim() || null,
    };
}

function shouldShowCandidate(result: MediaUnificationResult, normalizedTitle: string) {
    return result.decision !== "allow"
        || (normalizedTitle.length >= 4 && result.matchType === "similar" && result.score >= 0.4);
}

export async function findMediaUnificationCandidates(input: MediaUnificationInput) {
    const normalizedInput = normalizeInput(input);
    const normalizedTitle = normalizeMediaTitle(normalizedInput.title);

    if (normalizedTitle.length < 2) {
        return [];
    }

    const where = {
        ...(normalizedInput.excludeId ? {id: {not: normalizedInput.excludeId}} : {}),
        OR: [
            {normalizedTitle: {contains: normalizedTitle}},
            {titleAliases: {some: {normalizedTitle: {contains: normalizedTitle}}}},
        ],
    };

    if (normalizedInput.type === "anime") {
        const animes = await prisma.anime.findMany({
            where,
            select: {
                id: true,
                titleUa: true,
                titleRomaji: true,
                titleEn: true,
                titleJp: true,
                normalizedTitle: true,
                kind: true,
                status: true,
                dateRelease: true,
                episodes: true,
                duration: true,
                studioId: true,
                titleAliases: {
                    select: {
                        title: true,
                        normalizedTitle: true,
                        language: true,
                        source: true,
                        isPrimary: true,
                    },
                    where: {normalizedTitle: {contains: normalizedTitle}},
                },
            },
            take: 12,
        });

        return animes
            .map<MediaUnificationCandidate>((anime) => ({
                ...anime,
                type: "anime",
            }))
            .map((candidate) => scoreMediaCandidate(normalizedInput, candidate))
            .filter((result) => shouldShowCandidate(result, normalizedTitle))
            .sort(sortMediaUnificationResults)
            .slice(0, 8);
    }

    const mangas = await prisma.manga.findMany({
        where,
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            titleEn: true,
            titleJp: true,
            normalizedTitle: true,
            kind: true,
            status: true,
            dateRelease: true,
            chapters: true,
            volumes: true,
            publisherId: true,
            titleAliases: {
                select: {
                    title: true,
                    normalizedTitle: true,
                    language: true,
                    source: true,
                    isPrimary: true,
                },
                where: {normalizedTitle: {contains: normalizedTitle}},
            },
        },
        take: 12,
    });

    return mangas
        .map<MediaUnificationCandidate>((manga) => ({
            ...manga,
            type: "manga",
        }))
        .map((candidate) => scoreMediaCandidate(normalizedInput, candidate))
        .filter((result) => shouldShowCandidate(result, normalizedTitle))
        .sort(sortMediaUnificationResults)
        .slice(0, 8);
}
