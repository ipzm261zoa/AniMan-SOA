export type ContentSuggestionTargetTypeValue = "ANIME" | "MANGA" | "CHARACTER" | "PEOPLE";
export type ContentSuggestionStatusValue = "PENDING" | "APPROVED" | "REJECTED";
export type ContentSuggestionFieldType =
    | "string"
    | "nullableString"
    | "int"
    | "nullableInt"
    | "date"
    | "nullableDate"
    | "nullableRelation"
    | "relationList";

export type ContentSuggestionFieldConfig = {
    label: string;
    type: ContentSuggestionFieldType;
};

export const CONTENT_SUGGESTION_TARGET_LABELS: Record<ContentSuggestionTargetTypeValue, string> = {
    ANIME: "Аніме",
    MANGA: "Манга",
    CHARACTER: "Персонаж",
    PEOPLE: "Людина",
};

export const CONTENT_SUGGESTION_STATUS_LABELS: Record<ContentSuggestionStatusValue, string> = {
    PENDING: "Очікує",
    APPROVED: "Схвалено",
    REJECTED: "Відхилено",
};

export const CONTENT_SUGGESTION_FIELDS: Record<ContentSuggestionTargetTypeValue, Record<string, ContentSuggestionFieldConfig>> = {
    ANIME: {
        titleUa: {label: "Українська назва", type: "nullableString"},
        titleRomaji: {label: "Romaji назва", type: "string"},
        titleEn: {label: "Англійська назва", type: "nullableString"},
        titleJp: {label: "Японська назва", type: "nullableString"},
        imageUrl: {label: "Зображення", type: "nullableString"},
        description: {label: "Опис", type: "nullableString"},
        rating: {label: "Віковий рейтинг", type: "nullableString"},
        kind: {label: "Тип", type: "string"},
        episodes: {label: "Епізодів", type: "nullableInt"},
        status: {label: "Статус", type: "string"},
        dateRelease: {label: "Дата релізу", type: "nullableDate"},
        duration: {label: "Тривалість епізоду", type: "nullableInt"},
        studioId: {label: "Студія", type: "nullableRelation"},
        genreIds: {label: "Жанри", type: "relationList"},
    },
    MANGA: {
        titleUa: {label: "Українська назва", type: "nullableString"},
        titleRomaji: {label: "Romaji назва", type: "string"},
        titleEn: {label: "Англійська назва", type: "nullableString"},
        titleJp: {label: "Японська назва", type: "nullableString"},
        imageUrl: {label: "Зображення", type: "nullableString"},
        description: {label: "Опис", type: "nullableString"},
        kind: {label: "Тип", type: "string"},
        chapters: {label: "Розділів", type: "nullableInt"},
        volumes: {label: "Томів", type: "nullableInt"},
        dateRelease: {label: "Дата релізу", type: "nullableDate"},
        status: {label: "Статус", type: "string"},
        publisherId: {label: "Видавництво", type: "nullableRelation"},
        genreIds: {label: "Жанри", type: "relationList"},
    },
    CHARACTER: {
        nameUa: {label: "Українське ім’я", type: "nullableString"},
        nameEn: {label: "Англійське ім’я", type: "string"},
        nameJp: {label: "Японське ім’я", type: "nullableString"},
        altName: {label: "Альтернативні імена", type: "nullableString"},
        biography: {label: "Опис персонажу", type: "nullableString"},
        birthday: {label: "День народження", type: "nullableDate"},
        imageUrl: {label: "Зображення", type: "nullableString"},
    },
    PEOPLE: {
        nameUa: {label: "Українське ім’я", type: "nullableString"},
        nameEn: {label: "Англійське ім’я", type: "string"},
        nameJp: {label: "Японське ім’я", type: "nullableString"},
        altName: {label: "Альтернативні імена", type: "nullableString"},
        biography: {label: "Біографія", type: "nullableString"},
        birthday: {label: "День народження", type: "nullableDate"},
        other: {label: "Інше", type: "nullableString"},
        imageUrl: {label: "Зображення", type: "nullableString"},
    },
};

export function parseContentSuggestionTargetType(value: unknown): ContentSuggestionTargetTypeValue | null {
    if (value === "anime" || value === "ANIME") return "ANIME";
    if (value === "manga" || value === "MANGA") return "MANGA";
    if (value === "character" || value === "CHARACTER") return "CHARACTER";
    if (value === "people" || value === "PEOPLE") return "PEOPLE";

    return null;
}

export function parseContentSuggestionStatus(value: unknown): ContentSuggestionStatusValue | null {
    return value === "PENDING" || value === "APPROVED" || value === "REJECTED" ? value : null;
}

export function getContentSuggestionFieldConfig(targetType: ContentSuggestionTargetTypeValue, field: string) {
    return CONTENT_SUGGESTION_FIELDS[targetType][field] ?? null;
}

export function getContentSuggestionFieldOptions(targetType: ContentSuggestionTargetTypeValue) {
    return Object.entries(CONTENT_SUGGESTION_FIELDS[targetType]).map(([value, config]) => ({
        label: config.label,
        value,
    }));
}
