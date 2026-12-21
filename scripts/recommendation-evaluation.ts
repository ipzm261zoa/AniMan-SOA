/**
 * Офлайн-оцінка рекомендацій на історії користувачів — швидка, одно-сценарна (дефолтні налаштування).
 * Точка входу: npm run recommendations:evaluate   (або recommendations:evaluate:json — машинний вивід).
 * Багатосценарний аналог із розбором кейсів — scripts/recommendation-calibration.ts.
 *
 * МЕТОД (holdout): ховаємо ~20% найновіших вподобань кожного користувача (не більше --max-holdouts),
 * будуємо рекомендації БЕЗ них і дивимось, чи система поверне приховані тайтли в топ-K.
 *
 * МЕТРИКИ (на K = 5/10/20):
 *   hitRate   — % користувачів, у яких хоч одне приховане вгадано в топ-K
 *   precision — частка топ-K, що виявилась прихованою (точність)
 *   recall    — частка прихованих, що повернулась у топ-K (повнота)
 *   mrr       — наскільки високо стоїть перше влучання (1/ранг); більше = краще
 *   coverage  — яку частку каталогу система взагалі рекомендує (різноманіття)
 *
 * Прапорці: --k=5,10  --users=N  --min-interactions=2  --max-holdouts=3  --json  --debug-sql
 * ⚠️ На малій вибірці метрики шумні — читай як напрям, не точну істину.
 */
import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import type {PrismaClient} from "../src/generated/prisma/client";
import type {RecommendationItem} from "../src/features/recommendations/data/recommendations";

type MediaType = "anime" | "manga";
type InteractionSource = "list" | "review" | "favorite" | "review-reaction";

type PositiveInteraction = {
    type: MediaType;
    id: number;
    source: InteractionSource;
    date: Date;
};

type ReviewReactionRow = {
    userId: string;
    animeId: number | null;
    mangaId: number | null;
    createdAt: Date;
};

type MetricBucket = {
    cases: number;
    totalHoldouts: number;
    hitUsers: number;
    hits: number;
    reciprocalRankSum: number;
    recommendedKeys: Set<string>;
};

const DEFAULT_K_VALUES = [5, 10, 20];
const originalConsoleLog = console.log.bind(console);
let prisma: PrismaClient | null = null;

if (!process.argv.includes("--debug-sql")) {
    console.log = (...args: unknown[]) => {
        const firstArg = args[0];

        if (typeof firstArg === "string" && firstArg.startsWith("prisma:")) {
            return;
        }

        originalConsoleLog(...args);
    };
}

function getArgValue(name: string) {
    const prefix = `--${name}=`;
    const arg = process.argv.find((item) => item.startsWith(prefix));

    return arg ? arg.slice(prefix.length) : "";
}

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);

        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

function parseNumberArg(name: string, fallback: number) {
    const value = Number(getArgValue(name));

    return Number.isFinite(value) && value > 0 ? value : fallback;
}

function parseKValues() {
    const raw = getArgValue("k");

    if (!raw) {
        return DEFAULT_K_VALUES;
    }

    const values = raw
        .split(",")
        .map((item) => Number(item.trim()))
        .filter((item) => Number.isInteger(item) && item > 0);

    return values.length > 0 ? [...new Set(values)].sort((left, right) => left - right) : DEFAULT_K_VALUES;
}

function isJsonMode() {
    return process.argv.includes("--json");
}

function mediaKey(type: MediaType, id: number) {
    return `${type}:${id}`;
}

// «Позитивний» сигнал смаку: оцінка ≥7 або статус «дивлюсь/прочитано/в планах», але не «кинуто/відкладено».
function isPositiveListStatus(status: string, score: number | null) {
    if (typeof score === "number") {
        return score >= 7;
    }

    const normalizedStatus = status.toLowerCase();

    return (
        normalizedStatus.includes("план")
        || normalizedStatus.includes("див")
        || normalizedStatus.includes("перег")
        || normalizedStatus.includes("чит")
        || normalizedStatus.includes("проч")
        || normalizedStatus.includes("plan")
        || normalizedStatus.includes("watch")
        || normalizedStatus.includes("read")
        || normalizedStatus.includes("complete")
    ) && !normalizedStatus.includes("кин") && !normalizedStatus.includes("відклад") && !normalizedStatus.includes("drop");
}

function addInteraction(map: Map<string, PositiveInteraction>, interaction: PositiveInteraction) {
    const key = mediaKey(interaction.type, interaction.id);
    const current = map.get(key);

    if (!current || interaction.date > current.date) {
        map.set(key, interaction);
    }
}

// holdout = найновіші ~20% вподобань (мін 1, не більше maxHoldouts), які приховаємо й спробуємо вгадати.
function splitHoldouts(interactions: PositiveInteraction[], maxHoldouts: number) {
    const sorted = [...interactions].sort((left, right) => right.date.getTime() - left.date.getTime());
    const holdoutCount = Math.min(maxHoldouts, Math.max(1, Math.floor(sorted.length * 0.2)), sorted.length - 1);

    return sorted.slice(0, holdoutCount);
}

function updateBucket(bucket: MetricBucket, recommendations: RecommendationItem[], holdouts: PositiveInteraction[], k: number) {
    const expectedKeys = new Set(holdouts.map((item) => mediaKey(item.type, item.id)));
    const topItems = recommendations.slice(0, k);
    const topKeys = topItems.map((item) => mediaKey(item.type, item.item.id));
    const hits = topKeys.filter((key) => expectedKeys.has(key)).length;
    const firstHitIndex = topKeys.findIndex((key) => expectedKeys.has(key));

    bucket.cases += 1;
    bucket.totalHoldouts += holdouts.length;
    bucket.hits += hits;

    if (hits > 0) {
        bucket.hitUsers += 1;
    }

    if (firstHitIndex >= 0) {
        bucket.reciprocalRankSum += 1 / (firstHitIndex + 1);
    }

    for (const key of topKeys) {
        bucket.recommendedKeys.add(key);
    }
}

function createBucket(): MetricBucket {
    return {
        cases: 0,
        totalHoldouts: 0,
        hitUsers: 0,
        hits: 0,
        reciprocalRankSum: 0,
        recommendedKeys: new Set(),
    };
}

function formatPercent(value: number) {
    return `${(value * 100).toFixed(1)}%`;
}

function serializeBucket(bucket: MetricBucket, k: number, catalogSize: number) {
    return {
        k,
        users: bucket.cases,
        holdouts: bucket.totalHoldouts,
        hits: bucket.hits,
        hitRate: bucket.cases > 0 ? bucket.hitUsers / bucket.cases : 0,
        precision: bucket.cases > 0 ? bucket.hits / (bucket.cases * k) : 0,
        recall: bucket.totalHoldouts > 0 ? bucket.hits / bucket.totalHoldouts : 0,
        mrr: bucket.cases > 0 ? bucket.reciprocalRankSum / bucket.cases : 0,
        coverage: catalogSize > 0 ? bucket.recommendedKeys.size / catalogSize : 0,
        uniqueRecommended: bucket.recommendedKeys.size,
    };
}

async function main() {
    loadLocalEnv();

    const [{prisma: prismaClient}, {DEFAULT_RECOMMENDATION_SETTINGS, getUserRecommendations}] = await Promise.all([
        import("../src/lib/prisma"),
        import("../src/features/recommendations/data/recommendations"),
    ]);

    prisma = prismaClient;

    const kValues = parseKValues();
    const minInteractions = parseNumberArg("min-interactions", 2);
    const maxHoldouts = parseNumberArg("max-holdouts", 3);
    const userLimit = parseNumberArg("users", Number.MAX_SAFE_INTEGER);
    const users = await prisma.user.findMany({
        orderBy: {createdAt: "asc"},
        take: userLimit,
        select: {
            id: true,
            nickname: true,
            userAnimeLists: {
                select: {
                    animeId: true,
                    status: true,
                    score: true,
                    updatedAt: true,
                },
            },
            userMangaLists: {
                select: {
                    mangaId: true,
                    status: true,
                    score: true,
                    updatedAt: true,
                },
            },
            reviews: {
                select: {
                    animeId: true,
                    mangaId: true,
                    score: true,
                    updatedAt: true,
                },
            },
            favorites: {
                where: {
                    targetType: {in: ["ANIME", "MANGA", "PEOPLE"]},
                },
                select: {
                    targetType: true,
                    targetId: true,
                    createdAt: true,
                },
            },
        },
    });
    const reviewReactions = await prisma.$queryRaw<ReviewReactionRow[]>`
        SELECT
            rr."userId",
            r."animeId",
            r."mangaId",
            rr."createdAt"
        FROM "ReviewReaction" rr
        INNER JOIN "Review" r ON r."id" = rr."reviewId"
        WHERE rr."value" = 1
    `;
    const reviewReactionsByUser = new Map<string, ReviewReactionRow[]>();

    for (const reaction of reviewReactions) {
        const rows = reviewReactionsByUser.get(reaction.userId) ?? [];

        rows.push(reaction);
        reviewReactionsByUser.set(reaction.userId, rows);
    }

    const [animeCatalogSize, mangaCatalogSize] = await Promise.all([
        prisma.anime.count(),
        prisma.manga.count(),
    ]);
    const buckets = {
        anime: new Map(kValues.map((k) => [k, createBucket()])),
        manga: new Map(kValues.map((k) => [k, createBucket()])),
    };
    const signalCounts = {
        users: users.length,
        evaluatedAnimeUsers: 0,
        evaluatedMangaUsers: 0,
        list: 0,
        reviews: 0,
        favorites: 0,
        peopleFavorites: 0,
        reviewReactions: 0,
    };

    for (const user of users) {
        const positives = new Map<string, PositiveInteraction>();

        for (const item of user.userAnimeLists) {
            if (isPositiveListStatus(item.status, item.score)) {
                addInteraction(positives, {
                    type: "anime",
                    id: item.animeId,
                    source: "list",
                    date: item.updatedAt,
                });
                signalCounts.list += 1;
            }
        }

        for (const item of user.userMangaLists) {
            if (isPositiveListStatus(item.status, item.score)) {
                addInteraction(positives, {
                    type: "manga",
                    id: item.mangaId,
                    source: "list",
                    date: item.updatedAt,
                });
                signalCounts.list += 1;
            }
        }

        for (const review of user.reviews) {
            if (review.score !== null && review.score < 7) {
                continue;
            }

            if (review.animeId) {
                addInteraction(positives, {
                    type: "anime",
                    id: review.animeId,
                    source: "review",
                    date: review.updatedAt,
                });
                signalCounts.reviews += 1;
            }

            if (review.mangaId) {
                addInteraction(positives, {
                    type: "manga",
                    id: review.mangaId,
                    source: "review",
                    date: review.updatedAt,
                });
                signalCounts.reviews += 1;
            }
        }

        for (const favorite of user.favorites) {
            if (favorite.targetType === "PEOPLE") {
                signalCounts.peopleFavorites += 1;
                continue;
            }

            addInteraction(positives, {
                type: favorite.targetType === "ANIME" ? "anime" : "manga",
                id: favorite.targetId,
                source: "favorite",
                date: favorite.createdAt,
            });
            signalCounts.favorites += 1;
        }

        for (const reaction of reviewReactionsByUser.get(user.id) ?? []) {
            if (reaction.animeId) {
                addInteraction(positives, {
                    type: "anime",
                    id: reaction.animeId,
                    source: "review-reaction",
                    date: reaction.createdAt,
                });
                signalCounts.reviewReactions += 1;
            }

            if (reaction.mangaId) {
                addInteraction(positives, {
                    type: "manga",
                    id: reaction.mangaId,
                    source: "review-reaction",
                    date: reaction.createdAt,
                });
                signalCounts.reviewReactions += 1;
            }
        }

        const animeInteractions = [...positives.values()].filter((item) => item.type === "anime");
        const mangaInteractions = [...positives.values()].filter((item) => item.type === "manga");

        if (animeInteractions.length >= minInteractions) {
            const holdouts = splitHoldouts(animeInteractions, maxHoldouts);
            const recommendations = await getUserRecommendations(user.id, {
                settings: DEFAULT_RECOMMENDATION_SETTINGS,
                hiddenAnimeIds: holdouts.map((item) => item.id),
            });

            signalCounts.evaluatedAnimeUsers += 1;

            for (const k of kValues) {
                updateBucket(buckets.anime.get(k)!, recommendations.anime, holdouts, k);
            }
        }

        if (mangaInteractions.length >= minInteractions) {
            const holdouts = splitHoldouts(mangaInteractions, maxHoldouts);
            const recommendations = await getUserRecommendations(user.id, {
                settings: DEFAULT_RECOMMENDATION_SETTINGS,
                hiddenMangaIds: holdouts.map((item) => item.id),
            });

            signalCounts.evaluatedMangaUsers += 1;

            for (const k of kValues) {
                updateBucket(buckets.manga.get(k)!, recommendations.manga, holdouts, k);
            }
        }
    }

    const result = {
        generatedAt: new Date().toISOString(),
        settings: {
            method: DEFAULT_RECOMMENDATION_SETTINGS.method,
            contentWeight: DEFAULT_RECOMMENDATION_SETTINGS.contentWeight,
            collaborativeWeight: DEFAULT_RECOMMENDATION_SETTINGS.collaborativeWeight,
            minInteractions,
            maxHoldouts,
            k: kValues,
        },
        signals: signalCounts,
        catalog: {
            anime: animeCatalogSize,
            manga: mangaCatalogSize,
        },
        metrics: {
            anime: Object.fromEntries(kValues.map((k) => [k, serializeBucket(buckets.anime.get(k)!, k, animeCatalogSize)])),
            manga: Object.fromEntries(kValues.map((k) => [k, serializeBucket(buckets.manga.get(k)!, k, mangaCatalogSize)])),
        },
    };

    if (isJsonMode()) {
        console.log(JSON.stringify(result, null, 2));
        return;
    }

    console.log("Offline recommendation evaluation");
    console.log(`Users: ${signalCounts.users}`);
    console.log(`Evaluated anime users: ${signalCounts.evaluatedAnimeUsers}`);
    console.log(`Evaluated manga users: ${signalCounts.evaluatedMangaUsers}`);
    console.log(`Signals: list=${signalCounts.list}, reviews=${signalCounts.reviews}, favorites=${signalCounts.favorites}, peopleFavorites=${signalCounts.peopleFavorites}, reviewReactions=${signalCounts.reviewReactions}`);
    console.log("");
    console.log("Метод: ховаємо частину вподобань і перевіряємо, чи система поверне їх у топ-K. Метрики (більше = краще):");
    console.log("  hitRate=% користувачів із влучанням · precision=точність топ-K · recall=повнота · mrr=висота 1-го влучання · coverage=різноманіття");
    console.log("");

    for (const type of ["anime", "manga"] as const) {
        console.log(type.toUpperCase());

        for (const k of kValues) {
            const metric = serializeBucket(buckets[type].get(k)!, k, type === "anime" ? animeCatalogSize : mangaCatalogSize);

            console.log(
                `@${k}: users=${metric.users}, hitRate=${formatPercent(metric.hitRate)}, precision=${formatPercent(metric.precision)}, recall=${formatPercent(metric.recall)}, mrr=${metric.mrr.toFixed(3)}, coverage=${formatPercent(metric.coverage)} (${metric.uniqueRecommended})`,
            );
        }

        console.log("");
    }

}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma?.$disconnect();
    });
