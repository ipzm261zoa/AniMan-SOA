// Якщо користувачу сподобалась манга — пропонуємо її аніме-адаптацію, і навпаки,
// за умови, що тайтл ще не є у списку користувача.
export type AdaptationRelationRow = {
    fromAnimeId: number | null;
    fromMangaId: number | null;
    toAnimeId: number | null;
    toMangaId: number | null;
    relationType: string;
};

export type AdaptationSuggestion = {
    type: "anime" | "manga";
    id: number;
    sourceType: "anime" | "manga";
    sourceId: number;
};

type Endpoint = {type: "anime" | "manga"; id: number};

function relationEndpoints(relation: AdaptationRelationRow): Endpoint[] {
    const endpoints: Endpoint[] = [];

    if (relation.fromAnimeId) {
        endpoints.push({type: "anime", id: relation.fromAnimeId});
    }
    if (relation.fromMangaId) {
        endpoints.push({type: "manga", id: relation.fromMangaId});
    }
    if (relation.toAnimeId) {
        endpoints.push({type: "anime", id: relation.toAnimeId});
    }
    if (relation.toMangaId) {
        endpoints.push({type: "manga", id: relation.toMangaId});
    }

    return endpoints;
}

/**
 * Повертає пропозиції адаптацій: для кожного уподобаного тайтлу шукає адаптацію в іншому форматі,
 * якої ще немає у списку користувача. Дублі та нерелевантні зв'язки ігноруються.
 */
export function getAdaptationSuggestions(
    relations: AdaptationRelationRow[],
    liked: {animeIds: number[]; mangaIds: number[]},
    known: {animeIds: number[]; mangaIds: number[]},
): AdaptationSuggestion[] {
    const likedAnime = new Set(liked.animeIds);
    const likedManga = new Set(liked.mangaIds);
    const knownAnime = new Set(known.animeIds);
    const knownManga = new Set(known.mangaIds);
    const seen = new Set<string>();
    const suggestions: AdaptationSuggestion[] = [];

    for (const relation of relations) {
        if (relation.relationType !== "ADAPTATION") {
            continue;
        }

        const endpoints = relationEndpoints(relation);

        for (const source of endpoints) {
            const sourceLiked = source.type === "anime" ? likedAnime.has(source.id) : likedManga.has(source.id);

            if (!sourceLiked) {
                continue;
            }

            for (const target of endpoints) {
                if (target.type === source.type) {
                    continue; // потрібен інший формат (аніме <-> манга)
                }

                const targetKnown = target.type === "anime" ? knownAnime.has(target.id) : knownManga.has(target.id);

                if (targetKnown) {
                    continue;
                }

                const key = `${target.type}:${target.id}`;

                if (seen.has(key)) {
                    continue;
                }

                seen.add(key);
                suggestions.push({type: target.type, id: target.id, sourceType: source.type, sourceId: source.id});
            }
        }
    }

    return suggestions;
}
