import type {RankedMedia, RecommendationRails as Rails, RecommendationResponse} from "@animan/contracts";
import type {AnimeCard, MangaCard} from "@/types/payloads";

type RankedCard<Type extends RankedMedia["type"], Card> = Omit<RankedMedia, "type" | "id"> & {type: Type; item: Card};

/// Рекомендація сервісу, доповнена даними картки.
export type RecommendationItem = RankedCard<"anime", AnimeCard> | RankedCard<"manga", MangaCard>;
export type RecommendationRails = Rails<RecommendationItem>;
export type RecommendationResult = RecommendationResponse<RecommendationItem>;
