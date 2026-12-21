import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";
import type {
    MediaQualityIssue,
    MediaQualityItem,
    MediaQualityReportItem,
    MediaQualityType,
} from "@/lib/media-quality/types";

type AliasOwner = {
    type: MediaQualityType;
    id: number;
    title: string;
    aliasTitle: string;
};

type AliasIndex = Map<string, AliasOwner[]>;

const hasLatin = (value: string) => /\p{Script=Latin}/u.test(value);
const hasCyrillic = (value: string) => /\p{Script=Cyrillic}/u.test(value);
const hasJapanese = (value: string) => /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(value);

function isBlank(value: string | null | undefined) {
    return !value || value.trim().length === 0;
}

function addIssue(issues: MediaQualityIssue[], issue: MediaQualityIssue) {
    issues.push(issue);
}

function auditCriticalIntegrity(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    const normalizedRomaji = normalizeMediaTitle(item.titleRomaji);
    const primaryAlias = item.titleAliases.find((alias) => alias.isPrimary);

    if (isBlank(item.normalizedTitle)) {
        addIssue(issues, {
            code: "missing_normalized_title",
            severity: "error",
            field: "normalizedTitle",
            message: "Немає normalizedTitle, уніфікація та пошук можуть працювати некоректно.",
        });
    }

    if (!primaryAlias) {
        addIssue(issues, {
            code: "missing_primary_alias",
            severity: "error",
            field: "titleAliases",
            message: "Немає primary alias для основної Romaji назви.",
        });
    } else {
        const normalizedPrimaryAlias = primaryAlias.normalizedTitle || normalizeMediaTitle(primaryAlias.title);

        if (normalizedPrimaryAlias !== normalizedRomaji) {
            addIssue(issues, {
                code: "primary_alias_mismatch",
                severity: "error",
                field: "titleAliases",
                message: "Primary alias не збігається з titleRomaji.",
            });
        }
    }

    for (const alias of item.titleAliases) {
        if (isBlank(alias.normalizedTitle)) {
            addIssue(issues, {
                code: "empty_alias_normalized_title",
                severity: "error",
                field: "titleAliases",
                message: `Alias «${alias.title}» не має normalizedTitle.`,
            });
        }
    }
}

function auditNumericIntegrity(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    if (item.episodes != null && item.episodes <= 0) {
        addIssue(issues, {
            code: "invalid_episodes",
            severity: "error",
            field: "episodes",
            message: "Кількість епізодів має бути більшою за 0.",
        });
    }

    if (item.duration != null && item.duration <= 0) {
        addIssue(issues, {
            code: "invalid_duration",
            severity: "error",
            field: "duration",
            message: "Тривалість епізоду має бути більшою за 0.",
        });
    }

    const canSkipMangaProgress = item.type === "manga" && item.status === "Випускається";

    if (!canSkipMangaProgress && item.volumes != null && item.volumes < 0) {
        addIssue(issues, {
            code: "invalid_volumes",
            severity: "error",
            field: "volumes",
            message: "Кількість томів не може бути відʼємною.",
        });
    }

    if (!canSkipMangaProgress && item.chapters != null && item.chapters <= 0) {
        addIssue(issues, {
            code: "invalid_chapters",
            severity: "error",
            field: "chapters",
            message: "Кількість розділів має бути більшою за 0.",
        });
    }
}

function auditRequiredFields(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    if (isBlank(item.titleUa)) {
        addIssue(issues, {
            code: "missing_title_ua",
            severity: "warning",
            field: "titleUa",
            message: "Немає української назви.",
        });
    }

    if (isBlank(item.titleEn)) {
        addIssue(issues, {
            code: "missing_title_en",
            severity: "info",
            field: "titleEn",
            message: "Немає англійської назви.",
        });
    }

    if (isBlank(item.titleJp)) {
        addIssue(issues, {
            code: "missing_title_jp",
            severity: "info",
            field: "titleJp",
            message: "Немає японської назви.",
        });
    }

    if (isBlank(item.description)) {
        addIssue(issues, {
            code: "missing_description",
            severity: "warning",
            field: "description",
            message: "Немає опису.",
        });
    }

    if (isBlank(item.imageUrl)) {
        addIssue(issues, {
            code: "missing_image",
            severity: "info",
            field: "imageUrl",
            message: "Немає зображення.",
        });
    }

    if (!item.dateRelease) {
        addIssue(issues, {
            code: "missing_date_release",
            severity: "warning",
            field: "dateRelease",
            message: "Немає дати релізу.",
        });
    }

    if (item.genres.length === 0) {
        addIssue(issues, {
            code: "missing_genres",
            severity: "warning",
            field: "genres",
            message: "Немає жанрів.",
        });
    }
}

function auditAnimeFields(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    if (item.type !== "anime") return;

    if (!item.studioId) {
        addIssue(issues, {
            code: "missing_studio",
            severity: "warning",
            field: "studioId",
            message: "Немає студії.",
        });
    }

    if (item.episodes == null) {
        addIssue(issues, {
            code: "missing_episodes",
            severity: "warning",
            field: "episodes",
            message: "Немає кількості епізодів.",
        });
    }

    if (item.duration == null) {
        addIssue(issues, {
            code: "missing_duration",
            severity: "info",
            field: "duration",
            message: "Немає тривалості епізоду.",
        });
    }
}

function auditMangaFields(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    if (item.type !== "manga") return;

    const canSkipProgress = item.status === "Випускається";

    if (!item.publisherId) {
        addIssue(issues, {
            code: "missing_publisher",
            severity: "warning",
            field: "publisherId",
            message: "Немає видавництва.",
        });
    }

    if (!canSkipProgress && item.volumes == null) {
        addIssue(issues, {
            code: "missing_volumes",
            severity: "info",
            field: "volumes",
            message: "Немає кількості томів.",
        });
    }

    if (!canSkipProgress && item.chapters == null) {
        addIssue(issues, {
            code: "missing_chapters",
            severity: "warning",
            field: "chapters",
            message: "Немає кількості розділів.",
        });
    }
}

function auditTitleScripts(item: MediaQualityItem, issues: MediaQualityIssue[]) {
    if (item.titleUa && hasLatin(item.titleUa) && !hasCyrillic(item.titleUa)) {
        addIssue(issues, {
            code: "wrong_script_title_ua",
            severity: "warning",
            field: "titleUa",
            message: "Українська назва написана латиницею.",
        });
    }

    if (item.titleRomaji && hasCyrillic(item.titleRomaji)) {
        addIssue(issues, {
            code: "wrong_script_title_romaji",
            severity: "warning",
            field: "titleRomaji",
            message: "Romaji містить кирилицю.",
        });
    }

    if (item.titleEn && hasCyrillic(item.titleEn)) {
        addIssue(issues, {
            code: "wrong_script_title_en",
            severity: "warning",
            field: "titleEn",
            message: "Англійська назва містить кирилицю.",
        });
    }

    if (item.titleJp && !hasJapanese(item.titleJp) && (hasLatin(item.titleJp) || hasCyrillic(item.titleJp))) {
        addIssue(issues, {
            code: "wrong_script_title_jp",
            severity: "warning",
            field: "titleJp",
            message: "Японська назва не схожа на японський запис.",
        });
    }
}

function buildAliasIndex(items: MediaQualityItem[]): AliasIndex {
    const index: AliasIndex = new Map();

    for (const item of items) {
        for (const alias of item.titleAliases) {
            const normalizedTitle = alias.normalizedTitle || normalizeMediaTitle(alias.title);
            if (!normalizedTitle) continue;

            const owners = index.get(normalizedTitle) ?? [];
            owners.push({
                type: item.type,
                id: item.id,
                title: item.titleRomaji,
                aliasTitle: alias.title,
            });
            index.set(normalizedTitle, owners);
        }
    }

    return index;
}

function auditSuspiciousTranslations(item: MediaQualityItem, aliasIndex: AliasIndex, issues: MediaQualityIssue[]) {
    const titles = [
        {field: "titleUa", title: item.titleUa},
        {field: "titleEn", title: item.titleEn},
        {field: "titleJp", title: item.titleJp},
    ];

    for (const value of titles) {
        if (!value.title) continue;

        const normalizedTitle = normalizeMediaTitle(value.title);
        const relatedOwner = aliasIndex.get(normalizedTitle)
            ?.find((owner) => owner.type === item.type && owner.id !== item.id);

        if (!relatedOwner) continue;

        addIssue(issues, {
            code: "suspicious_title_translation",
            severity: "warning",
            field: value.field,
            message: "Назва збігається з alias іншого твору.",
            relatedMedia: {
                type: relatedOwner.type,
                id: relatedOwner.id,
                title: relatedOwner.title,
                matchedTitle: relatedOwner.aliasTitle,
            },
        });
    }
}

export function auditMediaQuality(items: MediaQualityItem[]): MediaQualityReportItem[] {
    const aliasIndex = buildAliasIndex(items);

    return items
        .map<MediaQualityReportItem>((item) => {
            const issues: MediaQualityIssue[] = [];

            auditCriticalIntegrity(item, issues);
            auditNumericIntegrity(item, issues);
            auditRequiredFields(item, issues);
            auditAnimeFields(item, issues);
            auditMangaFields(item, issues);
            auditTitleScripts(item, issues);
            auditSuspiciousTranslations(item, aliasIndex, issues);

            return {
                type: item.type,
                id: item.id,
                title: item.titleRomaji,
                issues,
            };
        })
        .filter((item) => item.issues.length > 0);
}
