import "dotenv/config";
import {PrismaClient} from "@/generated/prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
import {fetchAiringSchedules, fetchMediaInfo, searchAnimeByTitle} from "@/features/calendar/data/anilistAiring";
import {mapAniListStatus} from "@/features/calendar/helpers/lifecycleStatus";

// Аніме «в дорозі» — їх веде цикл (див. ANIME_STATUS_OPTIONS у src/lib/media/options.ts).
const IN_FLIGHT_STATUSES = ["Виходить", "Анонсовано"];
const WINDOW_PAST_DAYS = 2;
const WINDOW_FUTURE_DAYS = 28;
const SEARCH_DELAY_MS = 700;

type AiringRow = {animeId: number; episode: number; airingAt: Date};
type InFlightAnime = {
    id: number;
    anilistId: number | null;
    titleRomaji: string;
    titleJp: string | null;
    titleUa: string | null;
    status: string;
    episodes: number | null;
};

function createPrisma(): PrismaClient {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
        throw new Error("DATABASE_URL is not set.");
    }
    return new PrismaClient({adapter: new PrismaPg({connectionString})});
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
    const dryRun = process.argv.includes("--dry-run");
    const prisma = createPrisma();

    try {
        const anime: InFlightAnime[] = await prisma.anime.findMany({
            where: {status: {in: IN_FLIGHT_STATUSES}},
            select: {id: true, anilistId: true, titleRomaji: true, titleJp: true, titleUa: true, status: true, episodes: true},
        });
        console.log(`Аніме в обробці (Виходить/Анонсовано): ${anime.length}`);

        // 1. Резолв відсутніх anilistId за назвою.
        const resolved = new Map<number, number>(); // animeId -> anilistId
        const usedAniIds = new Set<number>(anime.map((a) => a.anilistId).filter((v): v is number => v != null));
        const needMatch = anime.filter((a) => a.anilistId == null);
        if (needMatch.length > 0) {
            console.log(`Без anilistId: ${needMatch.length} — шукаю за назвою${dryRun ? " (dry-run)" : ""}...`);
            for (const a of needMatch) {
                const title = a.titleRomaji || a.titleJp || a.titleUa || "";
                const match = title ? await searchAnimeByTitle(title) : null;
                if (match && !usedAniIds.has(match.id)) {
                    resolved.set(a.id, match.id);
                    usedAniIds.add(match.id);
                    console.log(`  ✓ [${a.id}] "${title}" → #${match.id}`);
                } else if (match) {
                    console.log(`  ⚠ [${a.id}] #${match.id} вже зайнятий, пропускаю`);
                } else {
                    console.log(`  ✗ [${a.id}] "${title}" не знайдено`);
                }
                await sleep(SEARCH_DELAY_MS);
            }
        }

        const animeByAniId = new Map<number, InFlightAnime>();
        for (const a of anime) {
            const aniId = a.anilistId ?? resolved.get(a.id) ?? null;
            if (aniId != null) {
                animeByAniId.set(aniId, a);
            }
        }
        if (animeByAniId.size === 0) {
            console.log("Немає anilistId — нічого синхронізувати.");
            return;
        }

        // 2. Статус + к-сть епізодів з AniList.
        const info = await fetchMediaInfo([...animeByAniId.keys()]);

        // 3. Оновлюємо anilistId (нові), status (цикл), episodes.
        let statusChanges = 0;
        let episodeChanges = 0;
        for (const [aniId, a] of animeByAniId) {
            const media = info.get(aniId);
            const newStatus = mapAniListStatus(media?.status);
            const data: {anilistId?: number; status?: string; episodes?: number} = {};
            if (resolved.has(a.id)) {
                data.anilistId = aniId;
            }
            if (newStatus && newStatus !== a.status) {
                data.status = newStatus;
                statusChanges += 1;
                console.log(`  ⟳ [${a.id}] «${a.status}» → «${newStatus}» (${a.titleRomaji})`);
            }
            if (media?.episodes != null && media.episodes !== a.episodes) {
                data.episodes = media.episodes;
                episodeChanges += 1;
            }
            if (!dryRun && Object.keys(data).length > 0) {
                await prisma.anime.update({where: {id: a.id}, data});
            }
        }
        console.log(`Змін статусу: ${statusChanges}, змін к-сті епізодів: ${episodeChanges}`);

        // 4. Розклад виходу серій у вікні [-14д, +21д].
        const nowSec = Math.floor(Date.now() / 1000);
        const fromSec = nowSec - WINDOW_PAST_DAYS * 86_400;
        const toSec = nowSec + WINDOW_FUTURE_DAYS * 86_400;
        const entries = await fetchAiringSchedules([...animeByAniId.keys()], fromSec, toSec);

        const rows: AiringRow[] = entries
            .map((entry): AiringRow | null => {
                const a = animeByAniId.get(entry.mediaId);
                return a ? {animeId: a.id, episode: entry.episode, airingAt: new Date(entry.airingAtSec * 1000)} : null;
            })
            .filter((row): row is AiringRow => row !== null);
        console.log(`Серій розкладу у вікні: ${rows.length}`);

        if (dryRun) {
            console.log("[dry-run] Нічого не збережено.");
            return;
        }

        const animeIds = [...animeByAniId.values()].map((a) => a.id);
        const windowStart = new Date(fromSec * 1000);
        await prisma.$transaction([
            // чистимо лише застарілі (минулі поза вікном) серії — їх уже не сповіщаємо
            prisma.airingEpisode.deleteMany({where: {airingAt: {lt: windowStart}}}),
            // upsert серій: на оновленні зберігаємо notified (НЕ скидаємо), тож сповіщення не дублюються
            ...rows.map((row) => prisma.airingEpisode.upsert({
                where: {animeId_episode: {animeId: row.animeId, episode: row.episode}},
                create: row,
                update: {airingAt: row.airingAt},
            })),
        ]);
        console.log(`Синхронізовано ${rows.length} серій для ${animeIds.length} аніме.`);
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
