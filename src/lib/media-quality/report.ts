import {prisma} from "@/lib/prisma";
import {auditMediaQuality} from "@/lib/media-quality/audit";
import type {
    MediaQualityItem,
    MediaQualityReportItem,
    MediaQualitySeverity,
    MediaQualityType,
} from "@/lib/media-quality/types";

export type MediaQualityFilters = {
    type?: MediaQualityType | "all";
    severity?: MediaQualitySeverity | "all";
};

export type MediaQualitySummary = {
    items: number;
    error: number;
    warning: number;
    info: number;
};

export function createMediaQualitySummary(report: MediaQualityReportItem[]): MediaQualitySummary {
    return report.reduce<MediaQualitySummary>((summary, item) => {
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

export function createMediaQualitySummaryByType(report: MediaQualityReportItem[]) {
    return {
        anime: createMediaQualitySummary(report.filter((item) => item.type === "anime")),
        manga: createMediaQualitySummary(report.filter((item) => item.type === "manga")),
    };
}

export function filterMediaQualityReport(report: MediaQualityReportItem[], filters: MediaQualityFilters) {
    return report
        .filter((item) => !filters.type || filters.type === "all" || item.type === filters.type)
        .map((item) => ({
            ...item,
            issues: item.issues.filter((issue) => (
                !filters.severity || filters.severity === "all" || issue.severity === filters.severity
            )),
        }))
        .filter((item) => item.issues.length > 0);
}

export async function getMediaQualityItems(): Promise<MediaQualityItem[]> {
    const [animes, mangas] = await Promise.all([
        prisma.anime.findMany({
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
        }),
        prisma.manga.findMany({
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
        }),
    ]);

    return [
        ...animes.map((anime) => ({
            ...anime,
            type: "anime" as const,
        })),
        ...mangas.map((manga) => ({
            ...manga,
            type: "manga" as const,
        })),
    ];
}

export async function getMediaQualityReport() {
    return auditMediaQuality(await getMediaQualityItems());
}
