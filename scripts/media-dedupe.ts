import "dotenv/config";
import {writeFile} from "node:fs/promises";
import {PrismaClient} from "@/generated/prisma/client";
import {PrismaPg} from "@prisma/adapter-pg";
import {scoreMediaCandidate, sortMediaUnificationResults} from "@/lib/media-unification/score";
import type {
    MediaTitleAliasForUnification,
    MediaUnificationCandidate,
    MediaUnificationDecision,
    MediaUnificationInput,
    MediaUnificationResult,
    MediaUnificationType,
} from "@/lib/media-unification/types";

type CliOptions = {
    json: boolean;
    out: string | null;
    decisions: Set<MediaUnificationDecision>;
};

type SourceMedia = MediaUnificationCandidate & {
    aliasesForQuery: MediaTitleAliasForUnification[];
};

type DeduplicationFinding = {
    type: MediaUnificationType;
    sourceId: number;
    sourceTitle: string;
    candidateId: number;
    candidateTitle: string;
    result: MediaUnificationResult;
};

const DECISION_ORDER: Record<MediaUnificationDecision, number> = {
    duplicate: 0,
    review: 1,
    related: 2,
    allow: 3,
};

function parseOptions(): CliOptions {
    const decisions = new Set<MediaUnificationDecision>(["duplicate", "review", "related"]);
    let json = false;
    let out: string | null = null;

    for (const arg of process.argv.slice(2)) {
        if (arg === "--json") {
            json = true;
        } else if (arg.startsWith("--out=")) {
            out = arg.slice("--out=".length).trim() || null;
            json = true;
        } else if (arg.startsWith("--decisions=")) {
            decisions.clear();
            for (const value of arg.slice("--decisions=".length).split(",")) {
                if (value === "duplicate" || value === "review" || value === "related" || value === "allow") {
                    decisions.add(value);
                }
            }
        }
    }

    return {json, out, decisions};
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

function getYear(date: Date | null) {
    return date ? date.getUTCFullYear() : null;
}

function getSourceInputs(source: SourceMedia): MediaUnificationInput[] {
    return source.aliasesForQuery.map((alias) => ({
        type: source.type,
        title: alias.title,
        excludeId: source.id,
        kind: source.kind,
        dateRelease: source.dateRelease,
        episodes: source.episodes,
        duration: source.duration,
        studioId: source.studioId,
        chapters: source.chapters,
        volumes: source.volumes,
        publisherId: source.publisherId,
    }));
}

function canCompare(source: SourceMedia, candidate: SourceMedia) {
    if (source.id === candidate.id) return false;

    return source.aliasesForQuery.some((sourceAlias) => (
        candidate.aliasesForQuery.some((candidateAlias) => (
            sourceAlias.normalizedTitle.includes(candidateAlias.normalizedTitle)
            || candidateAlias.normalizedTitle.includes(sourceAlias.normalizedTitle)
        ))
    ));
}

function getBestResult(source: SourceMedia, candidate: SourceMedia) {
    return getSourceInputs(source)
        .map((input) => scoreMediaCandidate(input, candidate))
        .sort(sortMediaUnificationResults)[0] ?? null;
}

function makePairKey(type: MediaUnificationType, leftId: number, rightId: number) {
    const [firstId, secondId] = [leftId, rightId].sort((left, right) => left - right);

    return `${type}:${firstId}:${secondId}`;
}

function compareMedia(items: SourceMedia[], decisions: Set<MediaUnificationDecision>) {
    const findings = new Map<string, DeduplicationFinding>();

    for (const source of items) {
        for (const candidate of items) {
            if (!canCompare(source, candidate)) continue;

            const result = getBestResult(source, candidate);
            if (!result || !decisions.has(result.decision)) continue;

            const key = makePairKey(source.type, source.id, candidate.id);
            const finding: DeduplicationFinding = {
                type: source.type,
                sourceId: source.id,
                sourceTitle: source.titleRomaji,
                candidateId: candidate.id,
                candidateTitle: candidate.titleRomaji,
                result,
            };
            const previous = findings.get(key);

            if (!previous || sortMediaUnificationResults(finding.result, previous.result) < 0) {
                findings.set(key, finding);
            }
        }
    }

    return [...findings.values()].sort((left, right) => {
        const decisionDiff = DECISION_ORDER[left.result.decision] - DECISION_ORDER[right.result.decision];
        if (decisionDiff !== 0) return decisionDiff;

        return sortMediaUnificationResults(left.result, right.result);
    });
}

async function getAnime(prisma: PrismaClient): Promise<SourceMedia[]> {
    const animes = await prisma.anime.findMany({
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
            },
        },
        orderBy: {id: "asc"},
    });

    return animes.map((anime) => ({
        ...anime,
        type: "anime",
        aliasesForQuery: anime.titleAliases,
    }));
}

async function getManga(prisma: PrismaClient): Promise<SourceMedia[]> {
    const mangas = await prisma.manga.findMany({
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
            },
        },
        orderBy: {id: "asc"},
    });

    return mangas.map((manga) => ({
        ...manga,
        type: "manga",
        aliasesForQuery: manga.titleAliases,
    }));
}

function createSummary(findings: DeduplicationFinding[]) {
    return findings.reduce<Record<MediaUnificationDecision, number>>((summary, finding) => {
        summary[finding.result.decision] += 1;

        return summary;
    }, {
        duplicate: 0,
        review: 0,
        related: 0,
        allow: 0,
    });
}

function toJsonReport(findings: DeduplicationFinding[]) {
    return {
        generatedAt: new Date().toISOString(),
        summary: createSummary(findings),
        findings: findings.map((finding) => ({
            type: finding.type,
            source: {
                id: finding.sourceId,
                title: finding.sourceTitle,
            },
            candidate: {
                id: finding.candidateId,
                title: finding.candidateTitle,
                href: finding.result.href,
            },
            decision: finding.result.decision,
            score: finding.result.score,
            matchType: finding.result.matchType,
            matchedBy: finding.result.matchedBy,
            matchedTitle: finding.result.matchedTitle,
            year: finding.result.year,
            reasons: finding.result.reasons,
        })),
    };
}

function printTextReport(findings: DeduplicationFinding[]) {
    const summary = createSummary(findings);

    console.log("Media dedupe report");
    console.log(`duplicate: ${summary.duplicate}, review: ${summary.review}, related: ${summary.related}`);
    console.log("");

    if (findings.length === 0) {
        console.log("No duplicate/review/related candidates found.");
        return;
    }

    for (const finding of findings) {
        const year = getYear(finding.result.year ? new Date(Date.UTC(finding.result.year, 0, 1)) : null);
        const reasons = finding.result.reasons.map((reason) => reason.label).join("; ");

        console.log(`[${finding.result.decision}] ${Math.round(finding.result.score * 100)}% ${finding.type}`);
        console.log(`  ${finding.sourceId}: ${finding.sourceTitle}`);
        console.log(`  ${finding.candidateId}: ${finding.candidateTitle}${year ? ` (${year})` : ""}`);
        console.log(`  match: ${finding.result.matchType}, by: ${finding.result.matchedBy}, title: ${finding.result.matchedTitle}`);
        console.log(`  reasons: ${reasons}`);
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
        const findings = [
            ...compareMedia(anime, options.decisions),
            ...compareMedia(manga, options.decisions),
        ];
        const report = toJsonReport(findings);

        if (options.out) {
            await writeFile(options.out, `${JSON.stringify(report, null, 2)}\n`, "utf8");
            console.log(`Media dedupe report written to ${options.out}`);
        } else if (options.json) {
            console.log(JSON.stringify(report, null, 2));
        } else {
            printTextReport(findings);
        }
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
