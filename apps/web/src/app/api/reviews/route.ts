import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {can} from "@/features/auth/helpers/permissions";
import {isReviewSentiment} from "@/features/reviews/helpers/reviews";
import {prisma} from "@/lib/prisma";

type ReviewBody = {
    id?: unknown;
    type?: unknown;
    mediaId?: unknown;
    sentiment?: unknown;
    score?: unknown;
    content?: unknown;
};

function normalizeScore(value: unknown) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const score = Number(value);

    if (!Number.isInteger(score) || score < 1 || score > 10) {
        return undefined;
    }

    return score;
}

function isReviewForMedia(review: {animeId: number | null; mangaId: number | null}, type: "anime" | "manga", mediaId: number) {
    return type === "anime" ? review.animeId === mediaId : review.mangaId === mediaId;
}

async function getUserListItem(userId: string, type: "anime" | "manga", mediaId: number) {
    if (type === "anime") {
        return prisma.userAnimeList.findUnique({
            where: {
                userId_animeId: {
                    userId,
                    animeId: mediaId,
                },
            },
            select: {score: true},
        });
    }

    return prisma.userMangaList.findUnique({
        where: {
            userId_mangaId: {
                userId,
                mangaId: mediaId,
            },
        },
        select: {score: true},
    });
}

function revalidateReviewPages(type: "anime" | "manga", mediaId: number) {
    revalidatePath(`/${type}/${mediaId}`);
    revalidatePath(`/${type}/${mediaId}/reviews`);
    revalidatePath(`/${type}/${mediaId}/reviews/create`);
}

function revalidateReviewDetail(type: "anime" | "manga", mediaId: number, reviewId: number) {
    revalidateReviewPages(type, mediaId);
    revalidatePath(`/${type}/${mediaId}/reviews/${reviewId}`);
}

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as ReviewBody;
    const type = body.type === "anime" || body.type === "manga" ? body.type : null;
    const mediaId = Number(body.mediaId);
    const content = typeof body.content === "string" ? body.content.trim() : "";
    const score = normalizeScore(body.score);

    if (!type || !Number.isInteger(mediaId) || mediaId <= 0) {
        return NextResponse.json({error: "Некоректний твір"}, {status: 400});
    }

    if (!isReviewSentiment(body.sentiment)) {
        return NextResponse.json({error: "Оберіть тип враження від твору"}, {status: 400});
    }

    if (score === undefined) {
        return NextResponse.json({error: "Оцінка відгуку має бути від 1 до 10"}, {status: 400});
    }

    if (content.length < 10) {
        return NextResponse.json({error: "Відгук має містити щонайменше 10 символів"}, {status: 400});
    }

    if (content.length > 3000) {
        return NextResponse.json({error: "Відгук має містити не більше 3000 символів"}, {status: 400});
    }

    const mediaExists = type === "anime"
        ? await prisma.anime.findUnique({where: {id: mediaId}, select: {id: true}})
        : await prisma.manga.findUnique({where: {id: mediaId}, select: {id: true}});

    if (!mediaExists) {
        return NextResponse.json({error: "Твір не знайдено"}, {status: 404});
    }

    const listItem = await getUserListItem(user.id, type, mediaId);

    if (!listItem) {
        return NextResponse.json({error: "Щоб написати відгук, спочатку додайте твір у свій список"}, {status: 403});
    }

    const where = type === "anime"
        ? {userId: user.id, animeId: mediaId}
        : {userId: user.id, mangaId: mediaId};

    const existingReview = await prisma.review.findFirst({
        where,
        select: {id: true},
    });

    const data = {
        title: body.sentiment,
        content,
        score,
        userId: user.id,
        animeId: type === "anime" ? mediaId : null,
        mangaId: type === "manga" ? mediaId : null,
    };

    const review = existingReview
        ? await prisma.review.update({
            where: {id: existingReview.id},
            data,
            select: {id: true},
        })
        : await prisma.review.create({
            data,
            select: {id: true},
        });

    revalidateReviewDetail(type, mediaId, review.id);

    return NextResponse.json({success: true, review});
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as ReviewBody;
    const id = Number(body.id);
    const type = body.type === "anime" || body.type === "manga" ? body.type : null;
    const mediaId = Number(body.mediaId);

    if (!type || !Number.isInteger(mediaId) || mediaId <= 0 || !Number.isInteger(id) || id <= 0) {
        return NextResponse.json({error: "Некоректний відгук"}, {status: 400});
    }

    const review = await prisma.review.findUnique({
        where: {id},
        select: {
            userId: true,
            animeId: true,
            mangaId: true,
        },
    });

    if (!review || !isReviewForMedia(review, type, mediaId)) {
        return NextResponse.json({error: "Відгук не знайдено"}, {status: 404});
    }

    if (review.userId !== user.id && !can(user.capabilities, "community.moderate")) {
        return NextResponse.json({error: "Недостатньо прав"}, {status: 403});
    }

    await prisma.review.delete({
        where: {id},
        select: {id: true},
    });

    revalidateReviewDetail(type, mediaId, id);

    return NextResponse.json({success: true});
}
