/**
 * Калібрування рекомендаційної системи — офлайн, на реальній історії користувачів.
 * (Розширена версія recommendation-evaluation.ts: багато сценаріїв змішування + режим --explain.)
 *
 * ЯК ВОНО ПРАЦЮЄ (holdout-перевірка):
 *   1. У кожного користувача збираємо «позитивні» взаємодії (списки, оцінки ≥7, улюблене, лайки відгуків).
 *   2. Ховаємо частину з них (останні 20%, але не більше --max-holdouts) — це "holdout".
 *   3. Будуємо рекомендації БЕЗ цих тайтлів у профілі й дивимось, чи система поверне їх у топ-K.
 *   Якщо повертає високо — добре вгадує смак; якщо ні або низько — є що покращувати.
 *
 * СЦЕНАРІЇ (--scenarios): порівнюємо стратегії змішування каналів content (жанри) та
 *   collaborative (схожі користувачі): adaptive-default, content-only, hybrid-80-20 … collaborative-only.
 *
 * МЕТРИКИ (рахуються на кількох K = 5/10/20):
 *   Hit       — частка користувачів, у яких ХОЧ ОДИН прихований тайтл потрапив у топ-K.
 *   Precision — яка частка топ-K виявилась прихованою (точність видачі).
 *   Recall    — яка частка ПРИХОВАНИХ тайтлів повернулась у топ-K (повнота).
 *   MRR       — наскільки ВИСОКО стоїть перше влучання (1/ранг, усереднено); більше = краще.
 *   Coverage  — яку частку каталогу система взагалі готова рекомендувати (різноманіття видач).
 *   Unique    — скільки РІЗНИХ тайтлів зустрілося в усіх видачах.
 *
 * ЗАПУСК:
 *   npx tsx scripts/recommendation-calibration.ts                       — повний звіт (усі сценарії)
 *   npx tsx scripts/recommendation-calibration.ts --scenarios=adaptive-default,content-only
 *   ... --k=5,10 --users=50 --min-interactions=2 --max-holdouts=3       — параметри вибірки
 *   ... --explain --explain-scenario=adaptive-default --explain-type=anime --explain-limit=6
 *                                                                       — детальний розбір кейсів (де стоїть holdout)
 *   ... --json                                                          — машинний вивід (JSON), без легенди й таблиць
 *   ... --debug-sql                                                     — не глушити SQL-логи Prisma
 *
 * ⚠️ На малій кількості користувачів метрики ШУМНІ — читай їх як напрям, а не точну істину.
 */
import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import type {PrismaClient} from "../src/generated/prisma/client";
import type {
    RecommendationItem,
    RecommendationSettings,
} from "../src/features/recommendations/data/recommendations";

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

type EvaluationCase = {
    userId: string;
    userLabel: string;
    type: MediaType;
    holdouts: PositiveInteraction[];
};

type CalibrationScenario = {
    key: string;
    label: string;
    note: string;
    settings?: RecommendationSettings;
};

type ScenarioBuckets = Record<MediaType, Map<number, MetricBucket>>;

type MediaTitleMaps = Record<MediaType, Map<number, string>>;

type ExplainOptions = {
    enabled: boolean;
    scenarioKeys: Set<string>;
    types: Set<MediaType>;
    limit: number;
    top: number;
};

type RecommendationSnapshot = {
    rank: number;
    id: number;
    title: string;
    score: number;
    contentScore: number;
    collaborativeScore: number;
    reasons: string[];
};

type HoldoutSnapshot = {
    id: number;
    title: string;
    source: InteractionSource;
    date: string;
    recommendation: RecommendationSnapshot | null;
};

type ExplainCase = {
    scenarioKey: string;
    scenarioLabel: string;
    userId: string;
    userLabel: string;
    type: MediaType;
    primaryK: number;
    hitAtK: boolean;
    firstHitRank: number | null;
    holdouts: HoldoutSnapshot[];
    recommendations: RecommendationSnapshot[];
};

const DEFAULT_K_VALUES = [5, 10, 20];
const PRIMARY_K = 10;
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

function parseScenarioKeys() {
    const raw = getArgValue("scenarios") || getArgValue("scenario");

    if (!raw) {
        return null;
    }

    return new Set(
        raw
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
    );
}

function parseStringSetArg(names: string[]) {
    const raw = names.map((name) => getArgValue(name)).find(Boolean);

    if (!raw) {
        return null;
    }

    return new Set(
        raw
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean),
    );
}

function parseMediaTypeSet(rawValues: Set<string> | null) {
    if (!rawValues || rawValues.has("all")) {
        return new Set<MediaType>(["anime", "manga"]);
    }

    const types = new Set<MediaType>();

    for (const value of rawValues) {
        if (value !== "anime" && value !== "manga") {
            throw new Error(`Unknown explain type: ${value}. Known: anime, manga, all`);
        }

        types.add(value);
    }

    return types;
}

function parseExplainOptions(scenarios: CalibrationScenario[], primaryK: number): ExplainOptions {
    const enabled = process.argv.includes("--explain");
    const scenarioKeys = parseStringSetArg(["explain-scenarios", "explain-scenario"]);
    const knownScenarioKeys = new Set(scenarios.map((scenario) => scenario.key));
    const defaultScenarioKey = knownScenarioKeys.has("adaptive-default")
        ? "adaptive-default"
        : scenarios[0]?.key;
    const selectedScenarioKeys = scenarioKeys?.has("all")
        ? knownScenarioKeys
        : scenarioKeys ?? new Set(defaultScenarioKey ? [defaultScenarioKey] : []);
    const missingScenarioKeys = [...selectedScenarioKeys].filter((key) => !knownScenarioKeys.has(key));

    if (missingScenarioKeys.length > 0) {
        throw new Error(`Unknown explain scenario(s): ${missingScenarioKeys.join(", ")}. Known: ${[...knownScenarioKeys].join(", ")}`);
    }

    return {
        enabled,
        scenarioKeys: selectedScenarioKeys,
        types: parseMediaTypeSet(parseStringSetArg(["explain-types", "explain-type"])),
        limit: parseNumberArg("explain-limit", 6),
        top: parseNumberArg("explain-top", Math.min(5, primaryK)),
    };
}

function isJsonMode() {
    return process.argv.includes("--json");
}

function mediaKey(type: MediaType, id: number) {
    return `${type}:${id}`;
}

function includesAny(value: string, needles: string[]) {
    return needles.some((needle) => value.includes(needle));
}

// Що вважаємо «позитивним» сигналом смаку: оцінка ≥7, або статус на кшталт «дивлюсь/прочитано/в планах»,
// але НЕ «кинуто/відкладено». Саме такі взаємодії формують профіль і стають кандидатами в holdout.
function isPositiveListStatus(status: string, score: number | null) {
    if (typeof score === "number") {
        return score >= 7;
    }

    const normalizedStatus = status.trim().toLocaleLowerCase("uk-UA");
    const positiveNeedles = [
        "\u043f\u043b\u0430\u043d",
        "\u0434\u0438\u0432",
        "\u043f\u0435\u0440\u0435\u0433",
        "\u0447\u0438\u0442",
        "\u043f\u0440\u043e\u0447",
        "plan",
        "watch",
        "read",
        "complete",
    ];
    const negativeNeedles = [
        "\u043a\u0438\u043d",
        "\u0432\u0456\u0434\u043a\u043b\u0430\u0434",
        "drop",
    ];

    return includesAny(normalizedStatus, positiveNeedles) && !includesAny(normalizedStatus, negativeNeedles);
}

function addInteraction(map: Map<string, PositiveInteraction>, interaction: PositiveInteraction) {
    const key = mediaKey(interaction.type, interaction.id);
    const current = map.get(key);

    if (!current || interaction.date > current.date) {
        map.set(key, interaction);
    }
}

// Відбирає holdout — НАЙНОВІШІ вподобання, які приховаємо й намагатимемось «вгадати» назад.
// Беремо ~20% (але мінімум 1 і не більше maxHoldouts) і завжди лишаємо хоча б 1 у профілі (sorted.length - 1).
function splitHoldouts(interactions: PositiveInteraction[], maxHoldouts: number) {
    const sorted = [...interactions].sort((left, right) => right.date.getTime() - left.date.getTime());
    const holdoutCount = Math.min(maxHoldouts, Math.max(1, Math.floor(sorted.length * 0.2)), sorted.length - 1);

    return sorted.slice(0, holdoutCount);
}

// Прогін одного кейса крізь метрики: скільки holdout-тайтлів потрапило в топ-K і де перше влучання.
function updateBucket(bucket: MetricBucket, recommendations: RecommendationItem[], holdouts: PositiveInteraction[], k: number) {
    const expectedKeys = new Set(holdouts.map((item) => mediaKey(item.type, item.id))); // що мали б вгадати
    const topItems = recommendations.slice(0, k);
    const topKeys = topItems.map((item) => mediaKey(item.type, item.item.id));
    const hits = topKeys.filter((key) => expectedKeys.has(key)).length;                 // влучань у топ-K
    const firstHitIndex = topKeys.findIndex((key) => expectedKeys.has(key));            // позиція першого (для MRR)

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

function createScenarioBuckets(kValues: number[]): ScenarioBuckets {
    return {
        anime: new Map(kValues.map((k): [number, MetricBucket] => [k, createBucket()])),
        manga: new Map(kValues.map((k): [number, MetricBucket] => [k, createBucket()])),
    };
}

// Зводить накопичений bucket у фінальні метрики (частки 0..1; у текстовому виводі множаться на 100%).
function serializeBucket(bucket: MetricBucket, k: number, catalogSize: number) {
    return {
        k,
        users: bucket.cases,
        holdouts: bucket.totalHoldouts,
        hits: bucket.hits,
        hitRate: bucket.cases > 0 ? bucket.hitUsers / bucket.cases : 0,            // кейсів із ≥1 влучанням
        precision: bucket.cases > 0 ? bucket.hits / (bucket.cases * k) : 0,         // влучань на слот топ-K
        recall: bucket.totalHoldouts > 0 ? bucket.hits / bucket.totalHoldouts : 0,  // влучань з усіх прихованих
        mrr: bucket.cases > 0 ? bucket.reciprocalRankSum / bucket.cases : 0,        // середнє 1/ранг першого влучання
        coverage: catalogSize > 0 ? bucket.recommendedKeys.size / catalogSize : 0, // охоплення каталогу
        uniqueRecommended: bucket.recommendedKeys.size,
    };
}

function cloneSettings(settings: RecommendationSettings, overrides: Partial<RecommendationSettings>): RecommendationSettings {
    return {
        ...settings,
        ...overrides,
        boostGenreIds: [...(overrides.boostGenreIds ?? settings.boostGenreIds)],
        muteGenreIds: [...(overrides.muteGenreIds ?? settings.muteGenreIds)],
    };
}

function createScenarios(defaultSettings: RecommendationSettings): CalibrationScenario[] {
    return [
        {
            key: "adaptive-default",
            label: "Adaptive default",
            note: "Current default; content/collaborative blend changes by user interaction count.",
        },
        {
            key: "content-only",
            label: "Content only",
            note: "Ranks by content profile only.",
            settings: cloneSettings(defaultSettings, {
                method: "content",
                contentWeight: 100,
                collaborativeWeight: 0,
                sort: "content-desc",
            }),
        },
        {
            key: "hybrid-80-20",
            label: "Hybrid 80/20",
            note: "Mostly content, light collaborative signal.",
            settings: cloneSettings(defaultSettings, {
                method: "hybrid",
                contentWeight: 80,
                collaborativeWeight: 20,
                sort: "score-desc",
            }),
        },
        {
            key: "hybrid-65-35",
            label: "Hybrid 65/35",
            note: "Explicit version of the nominal default weights.",
            settings: cloneSettings(defaultSettings, {
                method: "hybrid",
                contentWeight: 65,
                collaborativeWeight: 35,
                sort: "score-desc",
            }),
        },
        {
            key: "hybrid-50-50",
            label: "Hybrid 50/50",
            note: "Balanced content and collaborative ranking.",
            settings: cloneSettings(defaultSettings, {
                method: "hybrid",
                contentWeight: 50,
                collaborativeWeight: 50,
                sort: "score-desc",
            }),
        },
        {
            key: "hybrid-35-65",
            label: "Hybrid 35/65",
            note: "Collaborative-first hybrid.",
            settings: cloneSettings(defaultSettings, {
                method: "hybrid",
                contentWeight: 35,
                collaborativeWeight: 65,
                sort: "score-desc",
            }),
        },
        {
            key: "hybrid-20-80",
            label: "Hybrid 20/80",
            note: "Heavy collaborative blend with a content floor.",
            settings: cloneSettings(defaultSettings, {
                method: "hybrid",
                contentWeight: 20,
                collaborativeWeight: 80,
                sort: "score-desc",
            }),
        },
        {
            key: "collaborative-only",
            label: "Collaborative only",
            note: "Ranks only by similar-user signal.",
            settings: cloneSettings(defaultSettings, {
                method: "collaborative",
                contentWeight: 0,
                collaborativeWeight: 100,
                sort: "collaborative-desc",
            }),
        },
    ];
}

function filterScenarios(scenarios: CalibrationScenario[]) {
    const requestedKeys = parseScenarioKeys();

    if (!requestedKeys) {
        return scenarios;
    }

    const filtered = scenarios.filter((scenario) => requestedKeys.has(scenario.key));
    const foundKeys = new Set(filtered.map((scenario) => scenario.key));
    const missingKeys = [...requestedKeys].filter((key) => !foundKeys.has(key));

    if (missingKeys.length > 0) {
        throw new Error(`Unknown scenario(s): ${missingKeys.join(", ")}. Known: ${scenarios.map((scenario) => scenario.key).join(", ")}`);
    }

    return filtered;
}

function formatPercent(value: number) {
    return `${(value * 100).toFixed(1)}%`;
}

function formatNumber(value: number) {
    return value.toFixed(3);
}

function pad(value: string, length: number) {
    return value.length >= length ? value : `${value}${" ".repeat(length - value.length)}`;
}

function padLeft(value: string, length: number) {
    return value.length >= length ? value : `${" ".repeat(length - value.length)}${value}`;
}

function truncate(value: string, length: number) {
    if (value.length <= length) {
        return value;
    }

    return `${value.slice(0, Math.max(0, length - 3))}...`;
}

function getMetric(
    buckets: ScenarioBuckets,
    type: MediaType,
    k: number,
    catalogSize: number,
) {
    return serializeBucket(buckets[type].get(k) ?? createBucket(), k, catalogSize);
}

function compareMetrics(
    left: ReturnType<typeof serializeBucket>,
    right: ReturnType<typeof serializeBucket>,
) {
    return (
        right.hitRate - left.hitRate
        || right.mrr - left.mrr
        || right.recall - left.recall
        || right.precision - left.precision
    );
}

function getMediaTitle(item: {titleUa: string | null; titleRomaji: string | null; titleEn: string | null}) {
    return item.titleUa || item.titleRomaji || item.titleEn || "Untitled";
}

function getHoldoutTitle(titleMaps: MediaTitleMaps, type: MediaType, id: number) {
    return titleMaps[type].get(id) ?? `#${id}`;
}

function getRecommendationTitle(item: RecommendationItem) {
    return getMediaTitle(item.item);
}

function formatScore(value: number) {
    if (!Number.isFinite(value)) {
        return "0";
    }

    if (Math.abs(value) >= 10) {
        return value.toFixed(1);
    }

    return value.toFixed(3);
}

function formatReasons(reasons: string[]) {
    if (reasons.length === 0) {
        return "no reasons";
    }

    return reasons.slice(0, 3).join("; ");
}

function getExplainHitRank(recommendations: RecommendationItem[], holdouts: PositiveInteraction[]) {
    const expectedKeys = new Set(holdouts.map((item) => mediaKey(item.type, item.id)));
    const index = recommendations.findIndex((item) => expectedKeys.has(mediaKey(item.type, item.item.id)));

    return index >= 0 ? index + 1 : null;
}

function createExplainCase(
    scenario: CalibrationScenario,
    evaluationCase: EvaluationCase,
    recommendations: RecommendationItem[],
    titleMaps: MediaTitleMaps,
    primaryK: number,
    top: number,
): ExplainCase {
    const firstHitRank = getExplainHitRank(recommendations, evaluationCase.holdouts);
    const recommendationsByKey = new Map(
        recommendations.map((item, index): [string, RecommendationSnapshot] => [
            mediaKey(item.type, item.item.id),
            {
                rank: index + 1,
                id: item.item.id,
                title: getRecommendationTitle(item),
                score: item.score,
                contentScore: item.contentScore,
                collaborativeScore: item.collaborativeScore,
                reasons: item.reasons,
            },
        ]),
    );

    return {
        scenarioKey: scenario.key,
        scenarioLabel: scenario.label,
        userId: evaluationCase.userId,
        userLabel: evaluationCase.userLabel,
        type: evaluationCase.type,
        primaryK,
        hitAtK: firstHitRank !== null && firstHitRank <= primaryK,
        firstHitRank,
        holdouts: evaluationCase.holdouts.map((holdout) => ({
            id: holdout.id,
            title: getHoldoutTitle(titleMaps, holdout.type, holdout.id),
            source: holdout.source,
            date: holdout.date.toISOString(),
            recommendation: recommendationsByKey.get(mediaKey(holdout.type, holdout.id)) ?? null,
        })),
        recommendations: recommendations.slice(0, top).map((item, index) => ({
            rank: index + 1,
            id: item.item.id,
            title: getRecommendationTitle(item),
            score: item.score,
            contentScore: item.contentScore,
            collaborativeScore: item.collaborativeScore,
            reasons: item.reasons,
        })),
    };
}

function selectExplainCases(cases: ExplainCase[], limit: number) {
    return [...cases]
        .sort((left, right) => {
            if (left.hitAtK !== right.hitAtK) {
                return left.hitAtK ? 1 : -1;
            }

            const leftRank = left.firstHitRank ?? Number.MAX_SAFE_INTEGER;
            const rightRank = right.firstHitRank ?? Number.MAX_SAFE_INTEGER;

            return leftRank - rightRank;
        })
        .slice(0, limit);
}

function printExplainReport(explanations: ExplainCase[], options: ExplainOptions) {
    if (!options.enabled) {
        return;
    }

    console.log("Explanation report");
    console.log(`Showing ${explanations.length} case(s), misses first. Use --explain-limit=N, --explain-top=N, --explain-scenario=key, --explain-type=anime|manga|all.`);

    if (explanations.length === 0) {
        console.log("No cases matched the explanation filters.");
        console.log("");
        return;
    }

    for (const explanation of explanations) {
        const status = explanation.hitAtK ? `HIT @${explanation.primaryK}` : `MISS @${explanation.primaryK}`;
        const firstHit = explanation.firstHitRank === null ? "not found" : `rank ${explanation.firstHitRank}`;

        console.log("");
        console.log(`[${status}] ${explanation.scenarioLabel} (${explanation.scenarioKey}) / ${explanation.type} / user=${explanation.userLabel}`);
        console.log(`  first hit: ${firstHit}`);
        console.log("  holdouts:");

        for (const holdout of explanation.holdouts) {
            console.log(`    - #${holdout.id} ${holdout.title} (${holdout.source})`);

            if (holdout.recommendation) {
                console.log(
                    `      found rank=${holdout.recommendation.rank} `
                    + `score=${formatScore(holdout.recommendation.score)} `
                    + `content=${formatScore(holdout.recommendation.contentScore)} `
                    + `collaborative=${formatScore(holdout.recommendation.collaborativeScore)}`,
                );
                console.log(`      reasons: ${formatReasons(holdout.recommendation.reasons)}`);
            } else {
                console.log("      not present in recommendation candidates");
            }
        }

        console.log("  top recommendations:");

        for (const recommendation of explanation.recommendations) {
            console.log(
                `    ${recommendation.rank}. #${recommendation.id} ${recommendation.title} `
                + `score=${formatScore(recommendation.score)} content=${formatScore(recommendation.contentScore)} collaborative=${formatScore(recommendation.collaborativeScore)}`,
            );
            console.log(`       reasons: ${formatReasons(recommendation.reasons)}`);
        }
    }

    console.log("");
}

async function main() {
    loadLocalEnv();

    const [{prisma: prismaClient}, recommendationModule] = await Promise.all([
        import("../src/lib/prisma"),
        import("../src/features/recommendations/data/recommendations"),
    ]);
    const {DEFAULT_RECOMMENDATION_SETTINGS, getUserRecommendations} = recommendationModule;

    prisma = prismaClient;

    const kValues = parseKValues();
    const primaryK = kValues.includes(PRIMARY_K) ? PRIMARY_K : kValues[0];
    const minInteractions = parseNumberArg("min-interactions", 2);
    const maxHoldouts = parseNumberArg("max-holdouts", 3);
    const userLimit = parseNumberArg("users", Number.MAX_SAFE_INTEGER);
    const scenarios = filterScenarios(createScenarios(DEFAULT_RECOMMENDATION_SETTINGS));
    const explainOptions = parseExplainOptions(scenarios, primaryK);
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
    const cases: EvaluationCase[] = [];
    const signalCounts = {
        users: users.length,
        evaluatedAnimeUsers: 0,
        evaluatedMangaUsers: 0,
        list: 0,
        reviews: 0,
        favorites: 0,
        peopleFavorites: 0,
        reviewReactions: 0,
        animeHoldouts: 0,
        mangaHoldouts: 0,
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
            const userLabel = user.nickname || user.id;

            cases.push({userId: user.id, userLabel, type: "anime", holdouts});
            signalCounts.evaluatedAnimeUsers += 1;
            signalCounts.animeHoldouts += holdouts.length;
        }

        if (mangaInteractions.length >= minInteractions) {
            const holdouts = splitHoldouts(mangaInteractions, maxHoldouts);
            const userLabel = user.nickname || user.id;

            cases.push({userId: user.id, userLabel, type: "manga", holdouts});
            signalCounts.evaluatedMangaUsers += 1;
            signalCounts.mangaHoldouts += holdouts.length;
        }
    }

    const animeHoldoutIds = [...new Set(cases
        .flatMap((item) => item.holdouts)
        .filter((item) => item.type === "anime")
        .map((item) => item.id))];
    const mangaHoldoutIds = [...new Set(cases
        .flatMap((item) => item.holdouts)
        .filter((item) => item.type === "manga")
        .map((item) => item.id))];
    const [animeHoldoutTitles, mangaHoldoutTitles] = await Promise.all([
        animeHoldoutIds.length > 0
            ? prisma.anime.findMany({
                where: {id: {in: animeHoldoutIds}},
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                    titleEn: true,
                },
            })
            : Promise.resolve([]),
        mangaHoldoutIds.length > 0
            ? prisma.manga.findMany({
                where: {id: {in: mangaHoldoutIds}},
                select: {
                    id: true,
                    titleUa: true,
                    titleRomaji: true,
                    titleEn: true,
                },
            })
            : Promise.resolve([]),
    ]);
    const titleMaps: MediaTitleMaps = {
        anime: new Map(animeHoldoutTitles.map((item) => [item.id, getMediaTitle(item)])),
        manga: new Map(mangaHoldoutTitles.map((item) => [item.id, getMediaTitle(item)])),
    };
    const scenarioResults = [];

    for (const scenario of scenarios) {
        const buckets = createScenarioBuckets(kValues);
        const explanations: ExplainCase[] = [];

        for (const evaluationCase of cases) {
            const holdoutIds = evaluationCase.holdouts.map((item) => item.id);
            const recommendations = await getUserRecommendations(evaluationCase.userId, {
                settings: scenario.settings,
                hiddenAnimeIds: evaluationCase.type === "anime" ? holdoutIds : undefined,
                hiddenMangaIds: evaluationCase.type === "manga" ? holdoutIds : undefined,
            });
            const items = recommendations[evaluationCase.type];

            for (const k of kValues) {
                updateBucket(buckets[evaluationCase.type].get(k)!, items, evaluationCase.holdouts, k);
            }

            if (
                explainOptions.enabled
                && explainOptions.scenarioKeys.has(scenario.key)
                && explainOptions.types.has(evaluationCase.type)
            ) {
                explanations.push(createExplainCase(
                    scenario,
                    evaluationCase,
                    items,
                    titleMaps,
                    primaryK,
                    explainOptions.top,
                ));
            }
        }

        scenarioResults.push({
            scenario,
            buckets,
            explanations: selectExplainCases(explanations, explainOptions.limit),
        });
    }

    const result = {
        generatedAt: new Date().toISOString(),
        settings: {
            minInteractions,
            maxHoldouts,
            k: kValues,
            primaryK,
            explain: explainOptions.enabled
                ? {
                    scenarios: [...explainOptions.scenarioKeys],
                    types: [...explainOptions.types],
                    limit: explainOptions.limit,
                    top: explainOptions.top,
                }
                : false,
        },
        signals: signalCounts,
        catalog: {
            anime: animeCatalogSize,
            manga: mangaCatalogSize,
        },
        scenarios: scenarioResults.map(({scenario, buckets, explanations}) => ({
            key: scenario.key,
            label: scenario.label,
            note: scenario.note,
            settings: scenario.settings
                ? {
                    method: scenario.settings.method,
                    contentWeight: scenario.settings.contentWeight,
                    collaborativeWeight: scenario.settings.collaborativeWeight,
                    sort: scenario.settings.sort,
                }
                : {
                    method: "hybrid",
                    adaptive: true,
                },
            metrics: {
                anime: Object.fromEntries(kValues.map((k) => [
                    k,
                    serializeBucket(buckets.anime.get(k)!, k, animeCatalogSize),
                ])),
                manga: Object.fromEntries(kValues.map((k) => [
                    k,
                    serializeBucket(buckets.manga.get(k)!, k, mangaCatalogSize),
                ])),
            },
            explanations,
        })),
    };

    if (isJsonMode()) {
        console.log(JSON.stringify(result, null, 2));
        return;
    }

    console.log("Recommendation calibration");
    console.log(`Users: ${signalCounts.users}`);
    console.log(`Evaluation cases: anime=${signalCounts.evaluatedAnimeUsers} (${signalCounts.animeHoldouts} holdouts), manga=${signalCounts.evaluatedMangaUsers} (${signalCounts.mangaHoldouts} holdouts)`);
    console.log(`Signals: list=${signalCounts.list}, reviews=${signalCounts.reviews}, favorites=${signalCounts.favorites}, peopleFavorites=${signalCounts.peopleFavorites}, reviewReactions=${signalCounts.reviewReactions}`);
    console.log(`Scenarios: ${scenarios.map((scenario) => scenario.key).join(", ")}`);
    console.log("");
    // Легенда — щоб таблиці нижче читалися без знання жаргону метрик.
    console.log("Як читати: ховаємо частину вподобань кожного користувача й перевіряємо, чи система поверне їх у топ-K.");
    console.log("Метрики (більше = краще):");
    console.log("  Hit    — % користувачів, у яких хоч одне приховане вгадано в топ-K");
    console.log("  Prec   — частка топ-K, що виявилась прихованою (точність)");
    console.log("  Recall — частка прихованих, що повернулась у топ-K (повнота)");
    console.log("  MRR    — наскільки високо стоїть перше влучання (1/ранг)");
    console.log("  Cover  — яку частку каталогу система взагалі рекомендує (різноманіття)");
    console.log("  Unique — скільки різних тайтлів зустрілось у видачах");
    console.log(`⚠️  Вибірка мала (anime=${signalCounts.evaluatedAnimeUsers}, manga=${signalCounts.evaluatedMangaUsers} кейсів) — читай як напрям, не точну істину.`);
    console.log("");

    for (const type of ["anime", "manga"] as const) {
        const catalogSize = type === "anime" ? animeCatalogSize : mangaCatalogSize;
        const ranked = [...scenarioResults].sort((left, right) => compareMetrics(
            getMetric(left.buckets, type, primaryK, catalogSize),
            getMetric(right.buckets, type, primaryK, catalogSize),
        ));

        console.log(`${type.toUpperCase()} leaderboard @${primaryK}`);
        console.log(`${pad("Scenario", 24)} ${padLeft("Hit", 8)} ${padLeft("Prec", 8)} ${padLeft("Recall", 8)} ${padLeft("MRR", 8)} ${padLeft("Cover", 8)} ${padLeft("Unique", 8)}`);

        for (const {scenario, buckets} of ranked) {
            const metric = getMetric(buckets, type, primaryK, catalogSize);

            console.log([
                pad(truncate(scenario.label, 24), 24),
                padLeft(formatPercent(metric.hitRate), 8),
                padLeft(formatPercent(metric.precision), 8),
                padLeft(formatPercent(metric.recall), 8),
                padLeft(formatNumber(metric.mrr), 8),
                padLeft(formatPercent(metric.coverage), 8),
                padLeft(String(metric.uniqueRecommended), 8),
            ].join(" "));
        }

        console.log("");
    }

    console.log("Detailed metrics");

    for (const {scenario, buckets} of scenarioResults) {
        console.log(`${scenario.label} (${scenario.key})`);
        console.log(`  ${scenario.note}`);

        for (const type of ["anime", "manga"] as const) {
            const catalogSize = type === "anime" ? animeCatalogSize : mangaCatalogSize;
            const parts = kValues.map((k) => {
                const metric = getMetric(buckets, type, k, catalogSize);

                return `@${k} hit=${formatPercent(metric.hitRate)} precision=${formatPercent(metric.precision)} recall=${formatPercent(metric.recall)} mrr=${formatNumber(metric.mrr)} coverage=${formatPercent(metric.coverage)}`;
            });

            console.log(`  ${type}: ${parts.join(" | ")}`);
        }

        console.log("");
    }

    printExplainReport(
        scenarioResults.flatMap(({explanations}) => explanations),
        explainOptions,
    );
}

main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma?.$disconnect();
    });
