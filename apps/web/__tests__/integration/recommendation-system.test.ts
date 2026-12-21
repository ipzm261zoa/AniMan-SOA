import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {afterAll, beforeAll, describe, expect, test} from "vitest";
import {
    addCollaborativeScore,
    createCollaborativeScoreAccumulator,
    finalizeCollaborativeScores,
    getOverlapConfidence,
    getPositiveMediaVector,
    getWeightedSimilarityDetails,
} from "../../src/features/recommendations/data/collaborativeSimilarity";
import {getQualityScore} from "../../src/features/recommendations/data/qualityScore";
import {
    getMissingPrerequisiteExclusions,
} from "../../src/features/recommendations/data/userPreferenceProfile";
import {
    getRecommendationFeedbackWeight,
    isRecommendationFeedbackAction,
    shouldExcludeRecommendationFeedback,
} from "../../src/features/recommendations/helpers/recommendationFeedback";

type MediaType = "anime" | "manga";

type RelationRow = {
    fromAnimeId: number | null;
    fromMangaId: number | null;
    toAnimeId: number | null;
    toMangaId: number | null;
    relationType: string;
};

type RecommendationResult = Awaited<
    ReturnType<typeof import("../../src/features/recommendations/data/recommendations").getUserRecommendations>
>;

type PrismaClient = typeof import("../../src/lib/prisma").prisma;
type GetUserRecommendations = typeof import("../../src/features/recommendations/data/recommendations").getUserRecommendations;

const originalConsoleLog = console.log.bind(console);

console.log = (...args: unknown[]) => {
    const firstArg = args[0];

    if (typeof firstArg === "string" && firstArg.startsWith("prisma:")) {
        return;
    }

    originalConsoleLog(...args);
};

let prisma: PrismaClient;
let getUserRecommendations: GetUserRecommendations;

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);

        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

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

function getRecommendationKeys(result: RecommendationResult) {
    return [
        ...result.anime.map((item) => mediaKey(item.type, item.item.id)),
        ...result.manga.map((item) => mediaKey(item.type, item.item.id)),
    ];
}

function expectNoDuplicateRecommendations(result: RecommendationResult) {
    const recommendationKeys = getRecommendationKeys(result);

    expect(new Set(recommendationKeys).size).toBe(recommendationKeys.length);
}

function expectNoHiddenFeedbackRecommendations(
    result: RecommendationResult,
    hiddenFeedbackKeys: Set<string>,
) {
    for (const key of getRecommendationKeys(result)) {
        expect(hiddenFeedbackKeys.has(key), `${key} is hidden feedback but was recommended`).toBe(false);
    }
}

function expectNoNonPlannedListRecommendations(
    result: RecommendationResult,
    nonPlannedAnimeIds: Set<number>,
    nonPlannedMangaIds: Set<number>,
) {
    for (const item of result.anime) {
        expect(nonPlannedAnimeIds.has(item.item.id), `anime:${item.item.id} is already in a non-planned list`).toBe(false);
    }

    for (const item of result.manga) {
        expect(nonPlannedMangaIds.has(item.item.id), `manga:${item.item.id} is already in a non-planned list`).toBe(false);
    }
}

function expectNormalizedCollaborativeScores(result: RecommendationResult) {
    for (const item of [...result.anime, ...result.manga]) {
        expect(Number.isFinite(item.collaborativeScore), `${item.type}:${item.item.id} collaborative score should be finite`).toBe(true);
        expect(item.collaborativeScore, `${item.type}:${item.item.id} collaborative score should not be negative`).toBeGreaterThanOrEqual(0);
        // Колаборативний бал — зважене середнє сигналів (кожен ≤ 2.2); допуск на похибку чисел з рухомою комою.
        expect(item.collaborativeScore, `${item.type}:${item.item.id} collaborative score should be normalized`).toBeLessThanOrEqual(2.2 + 1e-9);
    }
}

function expectNoMissingPrerequisites(
    result: RecommendationResult,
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

describe("recommendation feedback rules", () => {
    test("accepts only active feedback actions used by the UI", () => {
        expect(isRecommendationFeedbackAction("INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("NOT_INTERESTED")).toBe(true);
        expect(isRecommendationFeedbackAction("HIDDEN")).toBe(true);
        expect(isRecommendationFeedbackAction("SEEN")).toBe(false);
    });

    test("uses positive, negative, and exclusion feedback with the expected meaning", () => {
        expect(getRecommendationFeedbackWeight("INTERESTED")).toBeGreaterThan(0);
        expect(getRecommendationFeedbackWeight("NOT_INTERESTED")).toBeLessThan(0);
        expect(shouldExcludeRecommendationFeedback("HIDDEN")).toBe(true);
        expect(shouldExcludeRecommendationFeedback("SEEN" as Parameters<typeof shouldExcludeRecommendationFeedback>[0])).toBe(false);
    });
});

describe("recommendation quality score", () => {
    test("does not reward titles without ratings", () => {
        expect(getQualityScore({averageRating: null, ratingCount: 100})).toBe(0);
        expect(getQualityScore({averageRating: 10, ratingCount: 0})).toBe(0);
    });

    test("rewards both stronger ratings and stronger confidence", () => {
        expect(getQualityScore({averageRating: 9, ratingCount: 20}))
            .toBeGreaterThan(getQualityScore({averageRating: 9, ratingCount: 1}));
        expect(getQualityScore({averageRating: 9, ratingCount: 10}))
            .toBeGreaterThan(getQualityScore({averageRating: 6, ratingCount: 10}));
    });
});

describe("collaborative weighted cosine similarity", () => {
    test("filters the user vector down to positive media signals", () => {
        const vector = getPositiveMediaVector(new Map([
            ["anime:1", 2],
            ["anime:2", 0],
            ["manga:1", -1],
        ]));

        expect([...vector.entries()]).toEqual([["anime:1", 2]]);
    });

    test("dampens weak overlap confidence", () => {
        expect(getOverlapConfidence(0)).toBe(0);
        expect(getOverlapConfidence(1)).toBeCloseTo(1 / 3);
        expect(getOverlapConfidence(4)).toBeCloseTo(4 / 6);
    });

    test("normalizes similarity instead of rewarding large lists by raw overlap", () => {
        const currentUser = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
        ]);
        const compactSimilarUser = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
        ]);
        const broadUserWithSameOverlap = new Map([
            ["anime:1", 1],
            ["anime:2", 1],
            ["anime:3", 10],
            ["anime:4", 10],
        ]);

        const compact = getWeightedSimilarityDetails(currentUser, compactSimilarUser);
        const broad = getWeightedSimilarityDetails(currentUser, broadUserWithSameOverlap);

        expect(compact.cosine).toBeCloseTo(1);
        expect(compact.confidence).toBeCloseTo(0.5);
        expect(compact.similarity).toBeCloseTo(0.5);
        expect(broad.dotProduct).toBe(compact.dotProduct);
        expect(broad.similarity).toBeLessThan(compact.similarity);
    });

    test("normalizes collaborative item score by the sum of neighbor similarities", () => {
        const accumulator = createCollaborativeScoreAccumulator();

        addCollaborativeScore(accumulator, "anime:10", 0.25, 2);
        addCollaborativeScore(accumulator, "anime:10", 0.75, 1);

        const scores = finalizeCollaborativeScores(accumulator);

        expect(scores.get("anime:10")).toBeCloseTo(1.25);
    });
});

describe("franchise prerequisite rules", () => {
    test("excludes sequels and prequels when the user does not know the prerequisite", () => {
        const exclusions = getMissingPrerequisiteExclusions(
            [
                {fromAnimeId: 1, fromMangaId: null, toAnimeId: 2, toMangaId: null, relationType: "SEQUEL"},
                {fromAnimeId: null, fromMangaId: 3, toAnimeId: null, toMangaId: 4, relationType: "SEQUEL"},
                {fromAnimeId: 5, fromMangaId: null, toAnimeId: 6, toMangaId: null, relationType: "PREQUEL"},
            ],
            [1],
            [],
        );

        expect([...exclusions.animeIds].sort((left, right) => left - right)).toEqual([5]);
        expect(exclusions.mangaIds).toEqual([4]);
        expect(exclusions.count).toBe(2);
    });
});

describe("recommendation system against real database signals", () => {
    beforeAll(async () => {
        loadLocalEnv();

        const imports = await Promise.all([
            import("../../src/lib/prisma"),
            import("../../src/features/recommendations/data/recommendations"),
        ]);

        prisma = imports[0].prisma;
        getUserRecommendations = imports[1].getUserRecommendations;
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
                recommendationFeedbacks: {
                    where: {targetType: {in: ["ANIME", "MANGA"]}},
                    select: {targetType: true, targetId: true, action: true},
                },
            },
        });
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
                signalCount: user.userAnimeLists.length
                    + user.userMangaLists.length
                    + user.reviews.length
                    + user.favorites.length
                    + user.recommendationFeedbacks.length,
            }))
            .filter((user) => user.signalCount > 0)
            .sort((left, right) => right.signalCount - left.signalCount);

        expect(usersWithSignals.length).toBeGreaterThan(0);

        for (const user of usersWithSignals) {
            const result = await getUserRecommendations(user.id);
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
