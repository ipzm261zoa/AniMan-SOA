// Категорії ролі людини у виробництві (enum, єдине джерело істини)
// + українські лейбли та порядок показу для виводу/фільтрів.
export type RoleType =
    | "DIRECTOR"
    | "WRITER"
    | "ORIGINAL_CREATOR"
    | "CHARACTER_DESIGN"
    | "ART"
    | "ANIMATION"
    | "PHOTOGRAPHY"
    | "SOUND"
    | "MUSIC"
    | "PRODUCER"
    | "EDITING"
    | "TRANSLATION"
    | "EFFECTS"
    | "OTHER";

// Record гарантує, що всі значення enum мають лейбл.
export const ROLE_TYPE_LABELS: Record<RoleType, string> = {
    DIRECTOR: "Режисер",
    WRITER: "Сценарист",
    ORIGINAL_CREATOR: "Автор оригіналу",
    CHARACTER_DESIGN: "Дизайн персонажів",
    ART: "Художник",
    ANIMATION: "Аніматор",
    PHOTOGRAPHY: "Оператор",
    SOUND: "Звук",
    MUSIC: "Музика",
    PRODUCER: "Продюсер",
    EDITING: "Редактура/Монтаж",
    TRANSLATION: "Переклад",
    EFFECTS: "Спецефекти",
    OTHER: "Інше",
};

export function roleTypeLabel(roleType: RoleType): string {
    return ROLE_TYPE_LABELS[roleType];
}

// Порядок показу категорій (вивід / фільтр).
export const ROLE_TYPE_ORDER: RoleType[] = [
    "DIRECTOR",
    "WRITER",
    "ORIGINAL_CREATOR",
    "CHARACTER_DESIGN",
    "ART",
    "ANIMATION",
    "PHOTOGRAPHY",
    "SOUND",
    "MUSIC",
    "PRODUCER",
    "EDITING",
    "TRANSLATION",
    "EFFECTS",
    "OTHER",
];
