import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

type ReactionBody = {
    reviewId?: unknown;
    value?: unknown;
};

function revalidateReviewMedia(review: {animeId: number | null; mangaId: number | null}) {
    if (review.animeId) {
        revalidatePath(`/anime/${review.animeId}`);
        revalidatePath(`/anime/${review.animeId}/reviews`);
        return;
    }

    if (review.mangaId) {
        revalidatePath(`/manga/${review.mangaId}`);
        revalidatePath(`/manga/${review.mangaId}/reviews`);
    }
}

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as ReactionBody;
    const reviewId = Number(body.reviewId);
    const value = Number(body.value);

    if (!Number.isInteger(reviewId) || reviewId <= 0 || (value !== 1 && value !== -1)) {
        return NextResponse.json({error: "Некоректна реакція"}, {status: 400});
    }

    const review = await prisma.review.findUnique({
        where: {id: reviewId},
        select: {
            userId: true,
            animeId: true,
            mangaId: true,
        },
    });

    if (!review) {
        return NextResponse.json({error: "Відгук не знайдено"}, {status: 404});
    }

    if (review.userId === user.id) {
        return NextResponse.json({error: "Не можна оцінювати власний відгук"}, {status: 403});
    }

    const current = await prisma.$queryRaw<Array<{value: number}>>`
        SELECT "value"
        FROM "ReviewReaction"
        WHERE "userId" = ${user.id} AND "reviewId" = ${reviewId}
        LIMIT 1
    `;

    if (current[0]?.value === value) {
        await prisma.$executeRaw`
            DELETE FROM "ReviewReaction"
            WHERE "userId" = ${user.id} AND "reviewId" = ${reviewId}
        `;
    } else {
        await prisma.$executeRaw`
            INSERT INTO "ReviewReaction" ("userId", "reviewId", "value", "createdAt", "updatedAt")
            VALUES (${user.id}, ${reviewId}, ${value}, NOW(), NOW())
            ON CONFLICT ("userId", "reviewId")
            DO UPDATE SET "value" = EXCLUDED."value", "updatedAt" = NOW()
        `;
    }

    revalidateReviewMedia(review);

    return NextResponse.json({success: true});
}
