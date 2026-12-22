import {existsSync} from "node:fs";
import {loadEnvFile} from "node:process";
import type {RecommendationResponse} from "@animan/contracts";
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import {recommend} from "../../src/engine/recommend";
import type {RecommendationSources} from "../../src/engine/signals";
import {createSources} from "../../src/sources";
import {createDatabase, type Database} from "../../src/storage/database";

if (!process.env.DATABASE_URL && existsSync(".env")) {
    loadEnvFile(".env");
}

type MediaType = "anime" | "manga";

type RelationRow = {
    fromAnimeId: number | null;
    fromMangaId: number | null;
    toAnimeId: number | null;
    toMangaId: number | null;
    relationType: string;
};

let prisma: Database;
let sources: RecommendationSources;

function mediaKey(type: MediaType, id: number) {
    return `${type}:${id}`;
}

function isPlannedStatus(status: string) {
    const normalizedStatus = status.toLowerCase();

    return normalizedStatus.includes("plan") || normalizedStatus.includes("\u043F\u043B\u0430\u043D");
}

function endpointKeys(relation: RelationRow, side: "from" | "to") {
    return side === "from"
        ? [
            relation.fromAnimeId ? mediaKey("anime", relation.fromAnimeId) : null,
            relation.fromMangaId ? mediaKey("manga", relation.fromMangaId) : null,
        ].filter(Boolean) as string[]
        : [
            relation.toAnimeId ? mediaKey("anime", relation.toAnimeId) : null,
            relation.toMangaId ? mediaKey("manga", relation.toMangaId) : null,
        ].filter(Boolean) as string[];
}

function getRecommendationKeys(result: RecommendationResponse) {
    return [
        ...result.anime.map((item) => mediaKey(item.type, item.id)),
        ...result.manga.map((item) => mediaKey(item.type, item.id)),
    ];
}

function expectNoDuplicateRecommendations(result: RecommendationResponse) {
    const recommendationKeys = getRecommendationKeys(result);

    expect(new Set(recommendationKeys).size).toBe(recommendationKeys.length);
}

function expectNoHiddenFeedbackRecommendations(
    result: RecommendationResponse,
    hiddenFeedbackKeys: Set<string>,
) {
    for (const key of getRecommendationKeys(result)) {
        expect(hiddenFeedbackKeys.has(key), `${key} is hidden feedback but was recommended`).toBe(false);
    }
}

function expectNoNonPlannedListRecommendations(
    result: RecommendationResponse,
    nonPlannedAnimeIds: Set<number>,
    nonPlannedMangaIds: Set<number>,
) {
    for (const item of result.anime) {
        expect(nonPlannedAnimeIds.has(item.id), `anime:${item.id} is already in a non-planned list`).toBe(false);
    }

    for (const item of result.manga) {
        expect(nonPlannedMangaIds.has(item.id), `manga:${item.id} is already in a non-planned list`).toBe(false);
    }
}

function expectNormalizedCollaborativeScores(result: RecommendationResponse) {
    for (const item of [...result.anime, ...result.manga]) {
        expect(Number.isFinite(item.collaborativeScore), `${item.type}:${item.id} collaborative score should be finite`).toBe(true);
        expect(item.collaborativeScore, `${item.type}:${item.id} collaborative score should not be negative`).toBeGreaterThanOrEqual(0);
        // Колаборативний бал — зважене середнє сигналів (кожен ≤ 2.2); допуск на похибку чисел з рухомою комою.
        expect(item.collaborativeScore, `${item.type}:${item.id} collaborative score should be normalized`).toBeLessThanOrEqual(2.2 + 1e-9);
    }
}

function expectNoMissingPrerequisites(
    result: RecommendationResponse,
    knownKeys: Set<string>,
    relations: RelationRow[],
) {
    const recommendationKeys = new Set(getRecommendationKeys(result));

    for (const relation of relations) {
        if (relation.relationType !== "SEQUEL" && relation.relationType !== "PREQUEL") {
            continue;
        }

        const prerequisites = relation.relationType === "SEQUEL"
            ? endpointKeys(relation, "from")
            : endpointKeys(relation, "to");
        const dependents = relation.relationType === "SEQUEL"
            ? endpointKeys(relation, "to")
            : endpointKeys(relation, "from");
        const hasPrerequisite = prerequisites.some((key) => knownKeys.has(key));

        if (hasPrerequisite) {
            continue;
        }

        for (const dependent of dependents) {
            if (knownKeys.has(dependent)) {
                continue;
            }

            expect(
                recommendationKeys.has(dependent),
                `recommended ${dependent} without prerequisite ${prerequisites.join(", ")}`,
            ).toBe(false);
        }
    }
}

describe.skipIf(!process.env.DATABASE_URL)("recommendation system against real database signals", () => {
    beforeAll(() => {
        prisma = createDatabase(process.env.DATABASE_URL ?? "");
        sources = createSources(prisma);
    });

    afterAll(async () => {
        await prisma?.$disconnect();
    });

    test("has real user signals to evaluate", async () => {
        const [users, animeListCount, mangaListCount, favoriteCount, feedbackCount] = await Promise.all([
            prisma.user.count(),
            prisma.userAnimeList.count(),
            prisma.userMangaList.count(),
            prisma.favorite.count({where: {targetType: {in: ["ANIME", "MANGA"]}}}),
            prisma.recommendationFeedback.count({where: {targetType: {in: ["ANIME", "MANGA"]}}}),
        ]);

        expect(users).toBeGreaterThan(0);
        expect(animeListCount + mangaListCount + favoriteCount + feedbackCount).toBeGreaterThan(0);
    });

    test("returns clean recommendations for users with existing behavior data", async () => {
        const users = await prisma.user.findMany({
            select: {
                id: true,
                nickname: true,
                userAnimeLists: {select: {animeId: true, status: true}},
                userMangaLists: {select: {mangaId: true, status: true}},
                reviews: {select: {animeId: true, mangaId: true}},
                favorites: {
                    where: {targetType: {in: ["ANIME", "MANGA"]}},
                    select: {targetType: true, targetId: true},
                },
            },
        });
        const feedbackByUser = Map.groupBy(
            await prisma.recommendationFeedback.findMany({where: {targetType: {in: ["ANIME", "MANGA"]}}}),
            (item) => item.userId,
        );
        const relations = await prisma.mediaRelation.findMany({
            where: {relationType: {in: ["SEQUEL", "PREQUEL"]}},
            select: {
                fromAnimeId: true,
                fromMangaId: true,
                toAnimeId: true,
                toMangaId: true,
                relationType: true,
            },
        });
        const usersWithSignals = users
            .map((user) => ({
                ...user,
                recommendationFeedbacks: feedbackByUser.get(user.id) ?? [],
                signalCount: user.userAnimeLists.length
                    + user.userMangaLists.length
                    + user.reviews.length
                    + user.favorites.length
                    + (feedbackByUser.get(user.id)?.length ?? 0),
            }))
            .filter((user) => user.signalCount > 0)
            .sort((left, right) => right.signalCount - left.signalCount);

        expect(usersWithSignals.length).toBeGreaterThan(0);

        for (const user of usersWithSignals) {
            const result = await recommend(sources, user.id);
            const nonPlannedAnimeIds = new Set(
                user.userAnimeLists
                    .filter((item) => !isPlannedStatus(item.status))
                    .map((item) => item.animeId),
            );
            const nonPlannedMangaIds = new Set(
                user.userMangaLists
                    .filter((item) => !isPlannedStatus(item.status))
                    .map((item) => item.mangaId),
            );
            const hiddenFeedbackKeys = new Set(
                user.recommendationFeedbacks
                    .filter((item) => item.action === "HIDDEN")
                    .map((item) => mediaKey(item.targetType === "ANIME" ? "anime" : "manga", item.targetId)),
            );
            const knownKeys = new Set([
                ...user.userAnimeLists.map((item) => mediaKey("anime", item.animeId)),
                ...user.userMangaLists.map((item) => mediaKey("manga", item.mangaId)),
                ...user.reviews.flatMap((item) => [
                    item.animeId ? mediaKey("anime", item.animeId) : null,
                    item.mangaId ? mediaKey("manga", item.mangaId) : null,
                ]).filter(Boolean) as string[],
                ...user.favorites.map((item) => mediaKey(item.targetType === "ANIME" ? "anime" : "manga", item.targetId)),
                ...user.recommendationFeedbacks
                    .filter((item) => item.action === "INTERESTED")
                    .map((item) => mediaKey(item.targetType === "ANIME" ? "anime" : "manga", item.targetId)),
            ]);

            expect(user.signalCount, `${user.nickname} should have recommendation signals`).toBeGreaterThan(0);
            expect(result.anime.length + result.manga.length, `${user.nickname} should receive recommendations`).toBeGreaterThan(0);

            expectNoDuplicateRecommendations(result);
            expectNormalizedCollaborativeScores(result);
            expectNoHiddenFeedbackRecommendations(result, hiddenFeedbackKeys);
            expectNoNonPlannedListRecommendations(result, nonPlannedAnimeIds, nonPlannedMangaIds);
            expectNoMissingPrerequisites(result, knownKeys, relations);
        }
    }, 30_000);
});
