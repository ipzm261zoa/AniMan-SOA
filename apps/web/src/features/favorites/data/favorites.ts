import {ContentType} from "@/generated/prisma/client";
import {toFavoriteTargetType, type FavoriteRouteType} from "@/features/favorites/helpers/favorites";
import {prisma} from "@/lib/prisma";

export type FavoriteState = {
    isFavorite: boolean;
};

export async function getUserFavoriteState(
    userId: string,
    type: FavoriteRouteType,
    targetId: number,
): Promise<FavoriteState> {
    const targetType = toFavoriteTargetType(type);

    if (!targetType) {
        return {
            isFavorite: false,
        };
    }

    const favorite = await prisma.favorite.findUnique({
        where: {
            userId_targetType_targetId: {
                userId,
                targetType: targetType as ContentType,
                targetId,
            },
        },
        select: {id: true},
    });

    return {
        isFavorite: Boolean(favorite),
    };
}

export async function getFavoriteCount(type: FavoriteRouteType, targetId: number): Promise<number> {
    const targetType = toFavoriteTargetType(type);

    if (!targetType) {
        return 0;
    }

    return prisma.favorite.count({where: {targetType: targetType as ContentType, targetId}});
}
