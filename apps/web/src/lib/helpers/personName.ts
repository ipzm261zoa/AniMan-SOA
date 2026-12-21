import {normalizeMediaTitle} from "@/lib/helpers/mediaTitle";

type NameAliasInput = {
    nameUa?: unknown;
    nameEn?: unknown;
    nameJp?: unknown;
    altName?: unknown;
};

type NameAlias = {
    name: string;
    normalizedName: string;
    language: string;
    source: string;
    isPrimary: boolean;
};

function toCleanName(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function getAltNames(value: unknown) {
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

export function normalizePersonName(name: string) {
    return normalizeMediaTitle(name);
}

export function buildNameAliases(input: NameAliasInput): NameAlias[] {
    const names = [
        {name: toCleanName(input.nameEn), language: "en", source: "manual", isPrimary: true},
        {name: toCleanName(input.nameUa), language: "ua", source: "manual", isPrimary: false},
        {name: toCleanName(input.nameJp), language: "jp", source: "manual", isPrimary: false},
        ...getAltNames(input.altName).map((name) => ({
            name,
            language: "alt",
            source: "manual_alt",
            isPrimary: false,
        })),
    ];

    const aliases = new Map<string, NameAlias>();

    for (const item of names) {
        if (!item.name) continue;

        const normalizedName = normalizePersonName(item.name);
        if (!normalizedName || aliases.has(normalizedName)) continue;

        aliases.set(normalizedName, {
            name: item.name,
            normalizedName,
            language: item.language,
            source: item.source,
            isPrimary: item.isPrimary,
        });
    }

    return [...aliases.values()];
}

export function getPrimaryNormalizedName(input: NameAliasInput) {
    return buildNameAliases(input).find((alias) => alias.isPrimary)?.normalizedName ?? "";
}
