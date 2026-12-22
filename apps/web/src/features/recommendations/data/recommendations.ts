import type {RankedMedia, RecommendationRequest, RecommendationSettings} from "@animan/contracts";
import type {RecommendationItem, RecommendationResult} from "@/features/recommendations/data/recommendationTypes";
import {type CatalogFilters, toCandidateCriteria} from "@/lib/helpers/catalog";
import {prisma} from "@/lib/prisma";
import {recommendationClient} from "@/lib/services/recommendationClient";
import {animeCardSelect, mangaCardSelect} from "@/types/payloads";

async function loadCards(ranked: RankedMedia[]) {
    const idsOf = (type: RankedMedia["type"]) => [...new Set(ranked.filter((item) => item.type === type).map((item) => item.id))];
    const [animeIds, mangaIds] = [idsOf("anime"), idsOf("manga")];
    const [anime, manga] = await Promise.all([
        animeIds.length > 0 ? prisma.anime.findMany({where: {id: {in: animeIds}}, select: animeCardSelect}) : [],
        mangaIds.length > 0 ? prisma.manga.findMany({where: {id: {in: mangaIds}}, select: mangaCardSelect}) : [],
    ]);

    return {
        anime: new Map(anime.map((card) => [card.id, card])),
        manga: new Map(manga.map((card) => [card.id, card])),
    };
}

/// Бали рахує recommendation-service, ядро додає до них картки творів зі свого каталогу.
export async function getUserRecommendations(
    userId: string,
    options: {
        animeFilters?: CatalogFilters;
        mangaFilters?: CatalogFilters;
        settings?: RecommendationSettings;
    } & Pick<RecommendationRequest, "coldStartGenreIds" | "includeRails"> = {},
): Promise<RecommendationResult> {
    const {animeFilters, mangaFilters, ...request} = options;
    const {anime, manga, rails, stats} = await recommendationClient.recommend(userId, {
        ...request,
        anime: animeFilters && toCandidateCriteria(animeFilters),
        manga: mangaFilters && toCandidateCriteria(mangaFilters),
    });
    const cards = await loadCards([
        ...anime,
        ...manga,
        ...(rails ? [...rails.forYou, ...rails.gems, ...rails.season, ...rails.crossMedia] : []),
    ]);

    // Твір могли видалити, поки сервіс рахував: таку рекомендацію пропускаємо.
    const withCards = (items: RankedMedia[]) => items.flatMap(({id, type, ...scores}): RecommendationItem[] => {
        if (type === "anime") {
            const item = cards.anime.get(id);

            return item ? [{...scores, type, item}] : [];
        }

        const item = cards.manga.get(id);

        return item ? [{...scores, type, item}] : [];
    });

    return {
        anime: withCards(anime),
        manga: withCards(manga),
        rails: rails && {
            forYou: withCards(rails.forYou),
            gems: withCards(rails.gems),
            season: withCards(rails.season),
            crossMedia: withCards(rails.crossMedia),
            tasteGenres: rails.tasteGenres,
        },
        stats,
    };
}
