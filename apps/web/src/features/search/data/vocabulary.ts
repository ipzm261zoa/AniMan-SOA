import {prisma} from "@/lib/prisma";
import {
    ANIME_KIND_OPTIONS,
    ANIME_RATING_OPTIONS,
    ANIME_STATUS_OPTIONS,
    MANGA_KIND_OPTIONS,
    MANGA_STATUS_OPTIONS,
} from "@/lib/media/options";
import {ANIME_EPISODE_RANGE_OPTIONS, YEAR_RANGE_OPTIONS} from "@/lib/helpers/catalog";

export type Genre = {id: number; name: string};

const TTL_MS = 5 * 60 * 1000;
let genreCache: {genres: Genre[]; at: number} | null = null;

// Кеш жанрів (TTL 5 хв) — потрібні для перетворення назв жанрів від моделі на id.
export async function getGenreVocabulary(): Promise<Genre[]> {
    if (genreCache && Date.now() - genreCache.at < TTL_MS) {
        return genreCache.genres;
    }
    const genres = await prisma.genre.findMany({orderBy: {name: "asc"}, select: {id: true, name: true}});
    genreCache = {genres, at: Date.now()};
    return genres;
}

// Керований словник для промпта: модель має повертати лише значення з цих списків.
export function formatFilterVocabulary(genres: Genre[]): string {
    const list = (values: string[]) => values.join(", ");
    return [
        `Жанри: ${list(genres.map((genre) => genre.name))}.`,
        `Статуси аніме: ${list(ANIME_STATUS_OPTIONS.map((option) => option.value))}.`,
        `Статуси манги: ${list(MANGA_STATUS_OPTIONS.map((option) => option.value))}.`,
        `Типи аніме: ${list(ANIME_KIND_OPTIONS.map((option) => option.value))}.`,
        `Типи манги: ${list(MANGA_KIND_OPTIONS.map((option) => option.value))}.`,
        `Рейтинги аніме: ${list(ANIME_RATING_OPTIONS.map((option) => option.value))}.`,
        `Роки (бакети): ${list(YEAR_RANGE_OPTIONS.map((option) => option.value))}.`,
        `Серії аніме (бакети, лише anime): ${ANIME_EPISODE_RANGE_OPTIONS.map((option) => `${option.value} (${option.label})`).join(", ")}.`,
    ].join("\n");
}
