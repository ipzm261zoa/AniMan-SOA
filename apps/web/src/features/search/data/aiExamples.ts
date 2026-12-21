import {prisma} from "@/lib/prisma";
import {getGenreVocabulary} from "@/features/search/data/vocabulary";

// Популярні жанри, які майже напевно мають контент у каталозі (для надійних прикладів).
const PREFERRED_GENRES = ["Екшн", "Драма", "Комедія", "Фентезі", "Пригоди", "Сьонен"];

// Будує приклади-запити з реальних даних БД (студія + наявні жанри + атрибути).
// Усі — атрибутні, тобто б'ють по нашому каталогу й повертають те, що в нас Є
// (на відміну від концептних на кшталт «аніме про їжу», де AI називає відсутні тайтли).
export function buildExamplePrompts(genreNames: string[], studioName: string | null): string[] {
    const available = new Set(genreNames);
    const picked = PREFERRED_GENRES.filter((genre) => available.has(genre)).map((genre) => genre.toLowerCase());

    const prompts: string[] = [];
    if (studioName) {
        prompts.push(`аніме студії ${studioName}`);
    }
    prompts.push("аніме з понад 30 серій");
    if (picked[0]) prompts.push(`${picked[0]} аніме`);
    if (picked[1]) prompts.push(`${picked[1]} після 2020`);
    if (picked[2]) prompts.push(`${picked[2]} без романтики`);
    if (picked[3]) prompts.push(`${picked[3]} аніме`);

    return prompts.slice(0, 6);
}

// Приклади для порожнього стану /search/ai, прив'язані до реального вмісту БД.
export async function getAiExamplePrompts(): Promise<string[]> {
    const [genres, studio] = await Promise.all([
        getGenreVocabulary(),
        prisma.studios.findFirst({orderBy: {animes: {_count: "desc"}}, select: {name: true}}),
    ]);
    return buildExamplePrompts(
        genres.map((genre) => genre.name),
        studio?.name ?? null,
    );
}
