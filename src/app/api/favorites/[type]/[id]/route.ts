import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {ContentType} from "@/generated/prisma/client";
import {getCurrentUser} from "@/lib/auth";
import {canAddFavorite, FAVORITE_LIMIT, getFavoriteLimitMessage, toFavoriteTargetType} from "@/features/favorites/helpers/favorites";
import {prisma} from "@/lib/prisma";

type FavoriteParams = {
    params: Promise<{
        type: string;
        id: string;
    }>;
};

type FavoriteMutationResult = {
    ok: boolean;
    isFavorite: boolean;
    favoriteCount: number;
    userFavoriteCount: number;
    error?: string;
};

function getPathType(targetType: ContentType) {
    switch (targetType) {
        case ContentType.ANIME:
            return "anime";
        case ContentType.MANGA:
            return "manga";
        case ContentType.PEOPLE:
            return "people";
        case ContentType.CHARACTER:
            return "character";
        default:
            return null;
    }
}

async function parseTarget({params}: FavoriteParams) {
    const {type, id} = await params;
    const targetType = toFavoriteTargetType(type);
    const targetId = Number(id);

    if (!targetType || !Number.isInteger(targetId) || targetId <= 0) {
        return null;
    }

    return {
        targetType: targetType as ContentType,
        targetId,
    };
}

async function targetExists(targetType: ContentType, targetId: number) {
    switch (targetType) {
        case ContentType.ANIME:
            return Boolean(await prisma.anime.findUnique({where: {id: targetId}, select: {id: true}}));
        case ContentType.MANGA:
            return Boolean(await prisma.manga.findUnique({where: {id: targetId}, select: {id: true}}));
        case ContentType.PEOPLE:
            return Boolean(await prisma.people.findUnique({where: {id: targetId}, select: {id: true}}));
        case ContentType.CHARACTER:
            return Boolean(await prisma.characters.findUnique({where: {id: targetId}, select: {id: true}}));
        default:
            return false;
    }
}

function revalidateFavoritePaths(user: {nickname: string}, targetType: ContentType, targetId: number) {
    const pathType = getPathType(targetType);

    if (pathType) {
        revalidatePath(`/${pathType}/${targetId}`);
    }

    revalidatePath(`/profile/${user.nickname}`);
    revalidatePath("/recommendations");
    revalidatePath("/recommendations/anime");
    revalidatePath("/recommendations/manga");
}

export async function GET(_request: Request, context: FavoriteParams) {
    const target = await parseTarget(context);

    if (!target) {
        return NextResponse.json({error: "Некоректний елемент"}, {status: 400});
    }

    const user = await getCurrentUser();
    const [favoriteCount, favorite] = await Promise.all([
        prisma.favorite.count({
            where: {
                targetType: target.targetType,
                targetId: target.targetId,
            },
        }),
        user
            ? prisma.favorite.findUnique({
                where: {
                    userId_targetType_targetId: {
                        userId: user.id,
                        targetType: target.targetType,
                        targetId: target.targetId,
                    },
                },
                select: {id: true},
            })
            : Promise.resolve(null),
    ]);

    return NextResponse.json({
        isFavorite: Boolean(favorite),
        favoriteCount,
        favoriteLimit: FAVORITE_LIMIT,
    });
}

export async function POST(_request: Request, context: FavoriteParams) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const target = await parseTarget(context);

    if (!target) {
        return NextResponse.json({error: "Некоректний елемент"}, {status: 400});
    }

    if (!await targetExists(target.targetType, target.targetId)) {
        return NextResponse.json({error: "Елемент не знайдено"}, {status: 404});
    }

    const result = await prisma.$transaction(async (tx): Promise<FavoriteMutationResult> => {
        await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${user.id} FOR UPDATE`;

        const existingFavorite = await tx.favorite.findUnique({
            where: {
                userId_targetType_targetId: {
                    userId: user.id,
                    targetType: target.targetType,
                    targetId: target.targetId,
                },
            },
            select: {id: true},
        });
        const userFavoriteCount = await tx.favorite.count({where: {userId: user.id}});

        if (!canAddFavorite({alreadyFavorited: Boolean(existingFavorite), totalCount: userFavoriteCount})) {
            const favoriteCount = await tx.favorite.count({
                where: {
                    targetType: target.targetType,
                    targetId: target.targetId,
                },
            });

            return {
                ok: false,
                isFavorite: false,
                favoriteCount,
                userFavoriteCount,
                error: getFavoriteLimitMessage(),
            };
        }

        if (!existingFavorite) {
            await tx.favorite.create({
                data: {
                    userId: user.id,
                    targetType: target.targetType,
                    targetId: target.targetId,
                },
                select: {id: true},
            });
        }

        const [favoriteCount, nextUserFavoriteCount] = await Promise.all([
            tx.favorite.count({
                where: {
                    targetType: target.targetType,
                    targetId: target.targetId,
                },
            }),
            tx.favorite.count({where: {userId: user.id}}),
        ]);

        return {
            ok: true,
            isFavorite: true,
            favoriteCount,
            userFavoriteCount: nextUserFavoriteCount,
        };
    });

    if (!result.ok) {
        return NextResponse.json({
            error: result.error,
            isFavorite: result.isFavorite,
            favoriteCount: result.favoriteCount,
            favoriteLimit: FAVORITE_LIMIT,
            userFavoriteCount: result.userFavoriteCount,
        }, {status: 409});
    }

    revalidateFavoritePaths(user, target.targetType, target.targetId);

    return NextResponse.json({
        success: true,
        isFavorite: result.isFavorite,
        favoriteCount: result.favoriteCount,
        favoriteLimit: FAVORITE_LIMIT,
        userFavoriteCount: result.userFavoriteCount,
    });
}

export async function DELETE(_request: Request, context: FavoriteParams) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const target = await parseTarget(context);

    if (!target) {
        return NextResponse.json({error: "Некоректний елемент"}, {status: 400});
    }

    const [deleteResult] = await prisma.$transaction([
        prisma.favorite.deleteMany({
            where: {
                userId: user.id,
                targetType: target.targetType,
                targetId: target.targetId,
            },
        }),
    ]);
    const [favoriteCount, userFavoriteCount] = await Promise.all([
        prisma.favorite.count({
            where: {
                targetType: target.targetType,
                targetId: target.targetId,
            },
        }),
        prisma.favorite.count({where: {userId: user.id}}),
    ]);

    if (deleteResult.count > 0) {
        revalidateFavoritePaths(user, target.targetType, target.targetId);
    }

    return NextResponse.json({
        success: true,
        isFavorite: false,
        favoriteCount,
        favoriteLimit: FAVORITE_LIMIT,
        userFavoriteCount,
    });
}
