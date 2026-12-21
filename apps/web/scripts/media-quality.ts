import "dotenv/config";
import {writeFile} from "node:fs/promises";
import {PrismaClient} from "@/generated/prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
import {auditMediaQuality} from "@/lib/media-quality/audit";
import type {
    MediaQualityItem,
    MediaQualityReportItem,
    MediaQualityType,
    MediaQualitySeverity,
} from "@/lib/media-quality/types";

type CliOptions = {
    json: boolean;
    out: string | null;
    severity: Set<MediaQualitySeverity>;
};

const SEVERITY_ORDER: Record<MediaQualitySeverity, number> = {
    error: 0,
    warning: 1,
    info: 2,
};

function parseOptions(): CliOptions {
    const severity = new Set<MediaQualitySeverity>(["error", "warning", "info"]);
    let json = false;
    let out: string | null = null;

    for (const arg of process.argv.slice(2)) {
        if (arg === "--json") {
            json = true;
        } else if (arg.startsWith("--out=")) {
            out = arg.slice("--out=".length).trim() || null;
            json = true;
        } else if (arg.startsWith("--severity=")) {
            severity.clear();
            for (const value of arg.slice("--severity=".length).split(",")) {
                if (value === "error" || value === "warning" || value === "info") {
                    severity.add(value);
                }
            }
        }
    }

    return {json, out, severity};
}

function createPrismaClient() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
        throw new Error("DATABASE_URL is not set.");
    }

    return new PrismaClient({
        adapter: new PrismaPg({connectionString}),
    });
}

async function getAnime(prisma: PrismaClient): Promise<MediaQualityItem[]> {
    const animes = await prisma.anime.findMany({
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            titleEn: true,
            titleJp: true,
            normalizedTitle: true,
            description: true,
            imageUrl: true,
            kind: true,
            status: true,
            dateRelease: true,
            episodes: true,
            duration: true,
            studioId: true,
            genres: {
                select: {
                    genreId: true,
                },
            },
            titleAliases: {
                select: {
                    title: true,
                    normalizedTitle: true,
                    language: true,
                    source: true,
                    isPrimary: true,
                },
            },
        },
        orderBy: {id: "asc"},
    });

    return animes.map((anime) => ({
        ...anime,
        type: "anime",
    }));
}

async function getManga(prisma: PrismaClient): Promise<MediaQualityItem[]> {
    const mangas = await prisma.manga.findMany({
        select: {
            id: true,
            titleUa: true,
            titleRomaji: true,
            titleEn: true,
            titleJp: true,
            normalizedTitle: true,
            description: true,
            imageUrl: true,
            kind: true,
            status: true,
            dateRelease: true,
            chapters: true,
            volumes: true,
            publisherId: true,
            genres: {
                select: {
                    genreId: true,
                },
            },
            titleAliases: {
                select: {
                    title: true,
                    normalizedTitle: true,
                    language: true,
                    source: true,
                    isPrimary: true,
                },
            },
        },
        orderBy: {id: "asc"},
    });

    return mangas.map((manga) => ({
        ...manga,
        type: "manga",
    }));
}

function filterBySeverity(report: MediaQualityReportItem[], severity: Set<MediaQualitySeverity>) {
    return report
        .map((item) => ({
            ...item,
            issues: item.issues.filter((issue) => severity.has(issue.severity)),
        }))
        .filter((item) => item.issues.length > 0)
        .sort((left, right) => {
            const leftSeverity = Math.min(...left.issues.map((issue) => SEVERITY_ORDER[issue.severity]));
            const rightSeverity = Math.min(...right.issues.map((issue) => SEVERITY_ORDER[issue.severity]));

            if (leftSeverity !== rightSeverity) return leftSeverity - rightSeverity;
            if (left.type !== right.type) return left.type.localeCompare(right.type);

            return left.id - right.id;
        });
}

function createSummary(report: MediaQualityReportItem[]) {
    return report.reduce<{items: number} & Record<MediaQualitySeverity, number>>((summary, item) => {
        summary.items += 1;

        for (const issue of item.issues) {
            summary[issue.severity] += 1;
        }

        return summary;
    }, {
        items: 0,
        error: 0,
        warning: 0,
        info: 0,
    });
}

function createSummaryByType(report: MediaQualityReportItem[]) {
    const summary: Record<MediaQualityType, ReturnType<typeof createSummary>> = {
        anime: createSummary([]),
        manga: createSummary([]),
    };

    for (const type of Object.keys(summary) as MediaQualityType[]) {
        summary[type] = createSummary(report.filter((item) => item.type === type));
    }

    return summary;
}

function toJsonReport(report: MediaQualityReportItem[]) {
    return {
        generatedAt: new Date().toISOString(),
        summary: createSummary(report),
        summaryByType: createSummaryByType(report),
        items: report,
    };
}

function printTextReport(report: MediaQualityReportItem[]) {
    const summary = createSummary(report);
    const summaryByType = createSummaryByType(report);

    console.log("Media quality report");
    console.log(`total items: ${summary.items}, error: ${summary.error}, warning: ${summary.warning}, info: ${summary.info}`);
    console.log(`anime items: ${summaryByType.anime.items}, error: ${summaryByType.anime.error}, warning: ${summaryByType.anime.warning}, info: ${summaryByType.anime.info}`);
    console.log(`manga items: ${summaryByType.manga.items}, error: ${summaryByType.manga.error}, warning: ${summaryByType.manga.warning}, info: ${summaryByType.manga.info}`);
    console.log("");

    if (report.length === 0) {
        console.log("No quality issues found.");
        return;
    }

    for (const item of report) {
        console.log(`[${item.type}] ${item.id}: ${item.title}`);

        for (const issue of item.issues) {
            const field = issue.field ? ` ${issue.field}` : "";
            const related = issue.relatedMedia
                ? ` -> ${issue.relatedMedia.type} ${issue.relatedMedia.id}: ${issue.relatedMedia.title}`
                : "";

            console.log(`  [${issue.severity}]${field}: ${issue.message}${related}`);
        }

        console.log("");
    }
}

async function main() {
    const options = parseOptions();
    const prisma = createPrismaClient();

    try {
        const [anime, manga] = await Promise.all([
            getAnime(prisma),
            getManga(prisma),
        ]);
        const report = filterBySeverity(auditMediaQuality([...anime, ...manga]), options.severity);
        const jsonReport = toJsonReport(report);

        if (options.out) {
            await writeFile(options.out, `${JSON.stringify(jsonReport, null, 2)}\n`, "utf8");
            console.log(`Media quality report written to ${options.out}`);
        } else if (options.json) {
            console.log(JSON.stringify(jsonReport, null, 2));
        } else {
            printTextReport(report);
        }
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
