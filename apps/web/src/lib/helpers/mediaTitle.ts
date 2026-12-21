type MediaTitleInput = {
    titleUa?: unknown;
    titleRomaji?: unknown;
    titleEn?: unknown;
    titleJp?: unknown;
    titleAlt?: unknown;
};

export type MediaTitleAliasInput = {
    title: string;
    normalizedTitle: string;
    language: string;
    source: string;
    isPrimary: boolean;
};

function toCleanTitle(value: unknown): string {
    return typeof value === "string" ? value.trim() : "";
}

function getAltTitles(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean);
    }

    if (typeof value !== "string") return [];

    return value
        .split(/\r?\n/)
        .map((item) => item.trim())
        .filter(Boolean);
}

export function normalizeMediaTitle(title: string): string {
    return title
        .normalize("NFKC")
        .toLocaleLowerCase("uk-UA")
        .replace(/[\u00d7\u2715\u2716]/g, " x ")
        .replace(/(^|\s)[x\u0445](?=\s|$)/giu, " ")
        .replace(/[\u2019'`\u00b4]/g, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim()
        .replace(/\s+/g, " ");
}

export function buildMediaTitleAliases(input: MediaTitleInput): MediaTitleAliasInput[] {
    const titles = [
        {title: toCleanTitle(input.titleRomaji), language: "romaji", source: "manual", isPrimary: true},
        {title: toCleanTitle(input.titleEn), language: "en", source: "manual", isPrimary: false},
        {title: toCleanTitle(input.titleUa), language: "ua", source: "manual", isPrimary: false},
        {title: toCleanTitle(input.titleJp), language: "jp", source: "manual", isPrimary: false},
        ...getAltTitles(input.titleAlt).map((title) => ({
            title,
            language: "alt",
            source: "manual_alt",
            isPrimary: false,
        })),
    ];

    const aliases = new Map<string, MediaTitleAliasInput>();

    for (const item of titles) {
        if (!item.title) continue;

        const normalizedTitle = normalizeMediaTitle(item.title);
        if (!normalizedTitle || aliases.has(normalizedTitle)) continue;

        aliases.set(normalizedTitle, {
            title: item.title,
            normalizedTitle,
            language: item.language,
            source: item.source,
            isPrimary: item.isPrimary,
        });
    }

    return [...aliases.values()];
}

export function getPrimaryNormalizedTitle(input: MediaTitleInput): string {
    return buildMediaTitleAliases(input).find((alias) => alias.isPrimary)?.normalizedTitle ?? "";
}

export function getReleaseYear(value: unknown): number | null {
    if (!value) return null;

    const date = value instanceof Date ? value : new Date(String(value));
    if (Number.isNaN(date.getTime())) return null;

    return date.getUTCFullYear();
}
