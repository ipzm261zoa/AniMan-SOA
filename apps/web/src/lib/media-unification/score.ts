import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";
import type {
    MediaTitleAliasForUnification,
    MediaUnificationCandidate,
    MediaUnificationDecision,
    MediaUnificationInput,
    MediaUnificationMatchedBy,
    MediaUnificationReason,
    MediaUnificationResult,
} from "@/lib/media-unification/types";

type RawTitleMatch = {
    matchedBy: MediaUnificationMatchedBy;
    title: string | null;
};

const MATCH_PRIORITY: MediaUnificationMatchedBy[] = ["romaji", "ua", "en", "jp", "alt"];

function getYear(date: Date | null) {
    return date ? date.getUTCFullYear() : null;
}

function getInputYear(value: MediaUnificationInput["dateRelease"]) {
    if (!value) return null;

    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.getUTCFullYear();
}

function getMatchedBy(alias: MediaTitleAliasForUnification): MediaUnificationMatchedBy {
    if (alias.source === "manual_alt") return "alt";
    if (alias.language === "ua" || alias.language === "en" || alias.language === "jp" || alias.language === "romaji") {
        return alias.language;
    }

    return alias.isPrimary ? "romaji" : "alt";
}

function sortAliasMatches(left: MediaTitleAliasForUnification, right: MediaTitleAliasForUnification) {
    return MATCH_PRIORITY.indexOf(getMatchedBy(left)) - MATCH_PRIORITY.indexOf(getMatchedBy(right));
}

function getBestAliasMatch(aliases: MediaTitleAliasForUnification[], normalizedTitle: string, exact: boolean) {
    return aliases
        .filter((alias) => exact
            ? alias.normalizedTitle === normalizedTitle
            : alias.normalizedTitle.includes(normalizedTitle))
        .sort(sortAliasMatches)[0] ?? null;
}

function getRawTitleMatches(candidate: MediaUnificationCandidate, normalizedTitle: string, exact: boolean) {
    const titles: RawTitleMatch[] = [
        {matchedBy: "romaji", title: candidate.titleRomaji},
        {matchedBy: "ua", title: candidate.titleUa},
        {matchedBy: "en", title: candidate.titleEn},
        {matchedBy: "jp", title: candidate.titleJp},
    ];

    return titles
        .filter((item): item is {matchedBy: MediaUnificationMatchedBy; title: string} => Boolean(item.title))
        .filter((item) => {
            const normalized = normalizeMediaTitle(item.title);
            return exact ? normalized === normalizedTitle : normalized.includes(normalizedTitle);
        });
}

function getMatchInfo(candidate: MediaUnificationCandidate, normalizedTitle: string) {
    const exactAlias = getBestAliasMatch(candidate.titleAliases, normalizedTitle, true);
    if (exactAlias) {
        return {
            matchType: "exact" as const,
            matchedBy: getMatchedBy(exactAlias),
            matchedTitle: exactAlias.title,
        };
    }

    const exactRawTitle = getRawTitleMatches(candidate, normalizedTitle, true)[0];
    if (exactRawTitle) {
        return {
            matchType: "exact" as const,
            matchedBy: exactRawTitle.matchedBy,
            matchedTitle: exactRawTitle.title,
        };
    }

    const similarAlias = getBestAliasMatch(candidate.titleAliases, normalizedTitle, false);
    if (similarAlias) {
        return {
            matchType: "similar" as const,
            matchedBy: getMatchedBy(similarAlias),
            matchedTitle: similarAlias.title,
        };
    }

    const similarRawTitle = getRawTitleMatches(candidate, normalizedTitle, false)[0];
    if (similarRawTitle) {
        return {
            matchType: "similar" as const,
            matchedBy: similarRawTitle.matchedBy,
            matchedTitle: similarRawTitle.title,
        };
    }

    return {
        matchType: candidate.normalizedTitle === normalizedTitle ? "exact" as const : "similar" as const,
        matchedBy: "romaji" as const,
        matchedTitle: candidate.titleRomaji,
    };
}

function getDecision(matchType: "exact" | "similar", score: number): MediaUnificationDecision {
    if (matchType === "similar" && score >= 0.55) return "related";
    if (matchType === "exact" && score >= 0.9) return "duplicate";
    if (score >= 0.65) return "review";
    return "allow";
}

function addReason(reasons: MediaUnificationReason[], code: string, label: string, weight: number) {
    reasons.push({code, label, weight});
}

function closeEnough(left: number | null | undefined, right: number | null | undefined, tolerance: number) {
    return typeof left === "number" && typeof right === "number" && Math.abs(left - right) <= tolerance;
}

function scoreProgress(input: MediaUnificationInput, candidate: MediaUnificationCandidate, reasons: MediaUnificationReason[]) {
    if (input.type === "anime") {
        if (input.episodes && candidate.episodes && input.episodes === candidate.episodes) {
            addReason(reasons, "episodes_exact", "Однакова кількість епізодів", 0.08);
        } else if (closeEnough(input.episodes, candidate.episodes, 2)) {
            addReason(reasons, "episodes_close", "Схожа кількість епізодів", 0.04);
        }

        if (input.duration && candidate.duration && input.duration === candidate.duration) {
            addReason(reasons, "duration_exact", "Однакова тривалість епізоду", 0.04);
        }
    } else {
        if (input.volumes && candidate.volumes && input.volumes === candidate.volumes) {
            addReason(reasons, "volumes_exact", "Однакова кількість томів", 0.05);
        } else if (closeEnough(input.volumes, candidate.volumes, 1)) {
            addReason(reasons, "volumes_close", "Схожа кількість томів", 0.03);
        }

        if (input.chapters && candidate.chapters && input.chapters === candidate.chapters) {
            addReason(reasons, "chapters_exact", "Однакова кількість розділів", 0.05);
        } else if (closeEnough(input.chapters, candidate.chapters, 3)) {
            addReason(reasons, "chapters_close", "Схожа кількість розділів", 0.03);
        }
    }
}

function scoreProducer(input: MediaUnificationInput, candidate: MediaUnificationCandidate, reasons: MediaUnificationReason[]) {
    if (input.type === "anime" && input.studioId && candidate.studioId && input.studioId === candidate.studioId) {
        addReason(reasons, "studio_exact", "Однакова студія", 0.1);
    }

    if (input.type === "manga" && input.publisherId && candidate.publisherId && input.publisherId === candidate.publisherId) {
        addReason(reasons, "publisher_exact", "Однакове видавництво", 0.1);
    }
}

export function scoreMediaCandidate(input: MediaUnificationInput, candidate: MediaUnificationCandidate): MediaUnificationResult {
    const normalizedTitle = normalizeMediaTitle(input.title);
    const matchInfo = getMatchInfo(candidate, normalizedTitle);
    const reasons: MediaUnificationReason[] = [];

    addReason(
        reasons,
        matchInfo.matchType === "exact" ? "title_exact" : "title_similar",
        matchInfo.matchType === "exact" ? "Точний збіг нормалізованої назви" : "Схожа нормалізована назва",
        matchInfo.matchType === "exact" ? 0.7 : 0.4,
    );

    if (input.kind && input.kind === candidate.kind) {
        addReason(reasons, "kind_exact", "Однаковий тип", 0.12);
    }

    const inputYear = getInputYear(input.dateRelease);
    const candidateYear = getYear(candidate.dateRelease);
    if (inputYear && candidateYear && inputYear === candidateYear) {
        addReason(reasons, "year_exact", "Однаковий рік релізу", 0.1);
    } else if (inputYear && candidateYear && Math.abs(inputYear - candidateYear) === 1) {
        addReason(reasons, "year_close", "Схожий рік релізу", 0.05);
    }

    scoreProgress(input, candidate, reasons);
    scoreProducer(input, candidate, reasons);

    const score = Math.min(1, Number(reasons.reduce((sum, reason) => sum + reason.weight, 0).toFixed(2)));

    return {
        id: candidate.id,
        type: candidate.type,
        titleUa: candidate.titleUa,
        titleRomaji: candidate.titleRomaji,
        titleEn: candidate.titleEn,
        titleJp: candidate.titleJp,
        kind: candidate.kind,
        status: candidate.status,
        year: candidateYear,
        href: `/${candidate.type}/${candidate.id}`,
        matchType: matchInfo.matchType,
        matchedBy: matchInfo.matchedBy,
        matchedTitle: matchInfo.matchedTitle,
        score,
        decision: getDecision(matchInfo.matchType, score),
        reasons,
    };
}

export function sortMediaUnificationResults(left: MediaUnificationResult, right: MediaUnificationResult) {
    if (left.score !== right.score) {
        return right.score - left.score;
    }

    if (left.matchType !== right.matchType) {
        return left.matchType === "exact" ? -1 : 1;
    }

    return (right.year ?? 0) - (left.year ?? 0);
}
