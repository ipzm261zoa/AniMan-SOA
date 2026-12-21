type CharacterVoiceInput = {
    peopleId?: unknown;
    language?: unknown;
    note?: unknown;
};

function toCleanString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

export function toCharacterVoiceRelations(value: unknown) {
    if (!Array.isArray(value)) {
        return [];
    }

    const selected = new Map<string, {peopleId: number; language: string | null; note: string | null}>();

    for (const item of value) {
        if (!item || typeof item !== "object") continue;

        const {peopleId, language, note} = item as CharacterVoiceInput;
        const parsedPeopleId = Number(peopleId);

        if (!Number.isInteger(parsedPeopleId) || parsedPeopleId <= 0) continue;

        const cleanLanguage = toCleanString(language);
        const key = `${parsedPeopleId}:${cleanLanguage.toLowerCase()}`;

        selected.set(key, {
            peopleId: parsedPeopleId,
            language: cleanLanguage || null,
            note: toCleanString(note) || null,
        });
    }

    return [...selected.values()];
}
