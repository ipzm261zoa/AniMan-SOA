import {prisma} from "@/lib/prisma";

/// Сутності, до яких можна лишати коментарі (media + каталог)
export type CommentEntityType = "anime" | "manga" | "character" | "people";

/// Колонка в моделі Comment, що зберігає id для кожного типу сутності
export const COMMENT_ENTITY_COLUMN = {
    anime: "animeId",
    manga: "mangaId",
    character: "characterId",
    people: "peopleId",
} as const satisfies Record<CommentEntityType, "animeId" | "mangaId" | "characterId" | "peopleId">;

export type CommentEntityColumn = (typeof COMMENT_ENTITY_COLUMN)[CommentEntityType];

export type CommentEntityColumns = {
    animeId: number | null;
    mangaId: number | null;
    characterId: number | null;
    peopleId: number | null;
};

/// Об'єкт усіх колонок-цілей із виставленою лише однією (решта null) — спільний для API-роуту та запиту коментарів
export function commentEntityColumns(type: CommentEntityType, id: number): CommentEntityColumns {
    const columns: CommentEntityColumns = {
        animeId: null,
        mangaId: null,
        characterId: null,
        peopleId: null,
    };

    columns[COMMENT_ENTITY_COLUMN[type]] = id;

    return columns;
}

export function toCommentEntityType(value: unknown): CommentEntityType | null {
    return value === "anime" || value === "manga" || value === "character" || value === "people" ? value : null;
}

export async function entityExists(type: CommentEntityType, id: number): Promise<boolean> {
    switch (type) {
        case "anime":
            return Boolean(await prisma.anime.findUnique({where: {id}, select: {id: true}}));
        case "manga":
            return Boolean(await prisma.manga.findUnique({where: {id}, select: {id: true}}));
        case "character":
            return Boolean(await prisma.characters.findUnique({where: {id}, select: {id: true}}));
        case "people":
            return Boolean(await prisma.people.findUnique({where: {id}, select: {id: true}}));
    }
}
