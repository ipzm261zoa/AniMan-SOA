/**
 * Діагностичний скрипт: перераховує «неявні сигнали» (наскільки користувачам зайшли тайтли
 * за статусом, оцінкою та прогресом перегляду) по всіх списках і друкує звіт покриття.
 *
 * Нічого НЕ пише в базу — рекомендації рахуються в момент запиту, тож це лише перевірка
 * й статистика: скільки користувачів мають сигнали, скільки без активності (нові користувачі),
 * який баланс позитивних/негативних сигналів. Повторний запуск дає той самий результат.
 *
 * Запуск: `npx tsx scripts/recommendation-affinity-backfill.ts` (додай `--json` для JSON-виводу).
 */
import {existsSync} from "node:fs";
import {resolve} from "node:path";
import {loadEnvFile} from "node:process";
import {getImplicitListWeight, getProgressRatio} from "../src/features/recommendations/data/implicitSignals";

const originalConsoleLog = console.log.bind(console);

console.log = (...args: unknown[]) => {
    const firstArg = args[0];

    if (typeof firstArg === "string" && firstArg.startsWith("prisma:")) {
        return;
    }

    originalConsoleLog(...args);
};

function loadLocalEnv() {
    for (const filename of [".env", ".env.local"]) {
        const envPath = resolve(process.cwd(), filename);

        if (existsSync(envPath)) {
            loadEnvFile(envPath);
        }
    }
}

type UserAccumulator = {
    entries: number;
    positive: number;
    negative: number;
    neutral: number;
    earlyDrops: number;
    weightSum: number;
};

function emptyAccumulator(): UserAccumulator {
    return {entries: 0, positive: 0, negative: 0, neutral: 0, earlyDrops: 0, weightSum: 0};
}

function record(acc: UserAccumulator, weight: number, isEarlyDrop: boolean) {
    acc.entries += 1;
    acc.weightSum += weight;

    if (weight > 0) {
        acc.positive += 1;
    } else if (weight < 0) {
        acc.negative += 1;
    } else {
        acc.neutral += 1;
    }

    if (isEarlyDrop) {
        acc.earlyDrops += 1;
    }
}

async function main() {
    loadLocalEnv();

    const {prisma} = await import("../src/lib/prisma");

    const [userCount, animeLists, mangaLists] = await Promise.all([
        prisma.user.count(),
        prisma.userAnimeList.findMany({
            select: {userId: true, status: true, score: true, episodes: true, anime: {select: {episodes: true}}},
        }),
        prisma.userMangaList.findMany({
            select: {
                userId: true,
                status: true,
                score: true,
                chapters: true,
                volumes: true,
                manga: {select: {chapters: true, volumes: true}},
            },
        }),
    ]);

    const byUser = new Map<string, UserAccumulator>();

    function accumulatorFor(userId: string) {
        const existing = byUser.get(userId);

        if (existing) {
            return existing;
        }

        const created = emptyAccumulator();
        byUser.set(userId, created);

        return created;
    }

    for (const item of animeLists) {
        const progressRatio = getProgressRatio(item.episodes, item.anime.episodes);
        const weight = getImplicitListWeight(item.status, item.score, progressRatio);
        const isEarlyDrop = weight < 0 && progressRatio !== null && progressRatio < 0.2; // кинуто на старті (<20% пройдено) — найсильніший негатив
        record(accumulatorFor(item.userId), weight, isEarlyDrop);
    }

    for (const item of mangaLists) {
        const progressRatio = getProgressRatio(item.chapters, item.manga.chapters)
            ?? getProgressRatio(item.volumes, item.manga.volumes);
        const weight = getImplicitListWeight(item.status, item.score, progressRatio);
        const isEarlyDrop = weight < 0 && progressRatio !== null && progressRatio < 0.2; // кинуто на старті (<20% пройдено) — найсильніший негатив
        record(accumulatorFor(item.userId), weight, isEarlyDrop);
    }

    const usersWithSignals = byUser.size;
    const totalEntries = animeLists.length + mangaLists.length;
    let positive = 0;
    let negative = 0;
    let neutral = 0;
    let earlyDrops = 0;

    for (const acc of byUser.values()) {
        positive += acc.positive;
        negative += acc.negative;
        neutral += acc.neutral;
        earlyDrops += acc.earlyDrops;
    }

    const summary = {
        users: userCount,
        usersWithSignals,
        coldStartUsers: Math.max(0, userCount - usersWithSignals),
        listEntries: totalEntries,
        animeEntries: animeLists.length,
        mangaEntries: mangaLists.length,
        positiveSignals: positive,
        negativeSignals: negative,
        neutralSignals: neutral,
        earlyDrops,
        writes: 0,
        idempotent: true,
    };

    if (process.argv.includes("--json")) {
        console.log(JSON.stringify(summary, null, 2));
    } else {
        console.log("Recommendation affinity backfill (implicit signals, no DB writes)");
        console.log(`  users:            ${summary.users} (cold-start: ${summary.coldStartUsers}, with signals: ${summary.usersWithSignals})`);
        console.log(`  list entries:     ${summary.listEntries} (anime ${summary.animeEntries}, manga ${summary.mangaEntries})`);
        console.log(`  signal polarity:  +${summary.positiveSignals} / -${summary.negativeSignals} / 0:${summary.neutralSignals}`);
        console.log(`  early drops:      ${summary.earlyDrops}`);
        console.log("  writes:           0 (нічого не пишемо в БД — рахуємо на льоту)");
    }

    await prisma.$disconnect();
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
