export const FAVORITE_LIMIT = 8;

export type FavoriteRouteType = "anime" | "manga" | "people" | "character";
export type FavoriteTargetType = "ANIME" | "MANGA" | "PEOPLE" | "CHARACTER";

const favoriteTargetTypes: Record<FavoriteRouteType, FavoriteTargetType> = {
    anime: "ANIME",
    manga: "MANGA",
    people: "PEOPLE",
    character: "CHARACTER",
};

export function toFavoriteTargetType(value: unknown): FavoriteTargetType | null {
    if (typeof value !== "string") {
        return null;
    }

    return favoriteTargetTypes[value as FavoriteRouteType] ?? null;
}

export function canAddFavorite({
    alreadyFavorited,
    totalCount,
}: {
    alreadyFavorited: boolean;
    totalCount: number;
}) {
    return alreadyFavorited || totalCount < FAVORITE_LIMIT;
}

export function getFavoriteLimitMessage() {
    return `Можна додати максимум ${FAVORITE_LIMIT} улюблених елементів`;
}
