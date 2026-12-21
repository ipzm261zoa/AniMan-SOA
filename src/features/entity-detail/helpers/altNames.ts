function normalizeName(value: string) {
    return value.trim().toLowerCase();
}

function splitAltNames(value: string | null) {
    if (!value) return [];
    return value.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

type NamedEntity = {
    nameUa: string | null;
    nameEn: string;
    nameJp: string | null;
    altName: string | null;
    aliases: {name: string; isPrimary: boolean}[];
};

// Видимі альтернативні імена: з altName + непервинних aliases, без головних імен і дублів (case-insensitive).
export function getVisibleAltNames(entity: NamedEntity): string[] {
    const mainNames = new Set(
        [entity.nameUa, entity.nameEn, entity.nameJp]
            .filter((item): item is string => Boolean(item))
            .map(normalizeName),
    );
    const visible = new Map<string, string>();
    const names = [
        ...splitAltNames(entity.altName),
        ...entity.aliases.filter((alias) => !alias.isPrimary).map((alias) => alias.name),
    ];

    for (const name of names) {
        const normalized = normalizeName(name);
        if (!normalized || mainNames.has(normalized) || visible.has(normalized)) continue;
        visible.set(normalized, name);
    }

    return [...visible.values()];
}
