import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {
    isRecommendationFeedbackAction,
    toRecommendationFeedbackTargetType,
} from "@/features/recommendations/helpers/recommendationFeedback";

type FeedbackBody = {
    type?: unknown;
    mediaId?: unknown;
    action?: unknown;
};

async function mediaExists(targetType: "ANIME" | "MANGA", targetId: number) {
    if (targetType === "ANIME") {
        return Boolean(await prisma.anime.findUnique({where: {id: targetId}, select: {id: true}}));
    }

    return Boolean(await prisma.manga.findUnique({where: {id: targetId}, select: {id: true}}));
}

function getMediaPath(targetType: "ANIME" | "MANGA", targetId: number) {
    return targetType === "ANIME" ? `/anime/${targetId}` : `/manga/${targetId}`;
}

function revalidateFeedbackPaths(targetType: "ANIME" | "MANGA", targetId: number) {
    revalidatePath("/recommendations");
    revalidatePath("/recommendations/anime");
    revalidatePath("/recommendations/manga");
    revalidatePath(getMediaPath(targetType, targetId));
}

function parseBody(body: FeedbackBody) {
    const targetType = toRecommendationFeedbackTargetType(body.type);
    const targetId = Number(body.mediaId);

    if (!targetType || !Number.isInteger(targetId) || targetId <= 0) {
        return null;
    }

    return {targetType, targetId};
}

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as FeedbackBody;
    const target = parseBody(body);

    if (!target || !isRecommendationFeedbackAction(body.action)) {
        return NextResponse.json({error: "Некоректний feedback"}, {status: 400});
    }

    if (!await mediaExists(target.targetType, target.targetId)) {
        return NextResponse.json({error: "Твір не знайдено"}, {status: 404});
    }

    const feedback = await prisma.recommendationFeedback.upsert({
        where: {
            userId_targetType_targetId: {
                userId: user.id,
                targetType: target.targetType,
                targetId: target.targetId,
            },
        },
        create: {
            userId: user.id,
            targetType: target.targetType,
            targetId: target.targetId,
            action: body.action,
        },
        update: {
            action: body.action,
        },
        select: {
            action: true,
        },
    });

    revalidateFeedbackPaths(target.targetType, target.targetId);

    return NextResponse.json({success: true, feedback});
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as FeedbackBody;
    const target = parseBody(body);

    if (!target) {
        return NextResponse.json({error: "Некоректний feedback"}, {status: 400});
    }

    await prisma.recommendationFeedback.deleteMany({
        where: {
            userId: user.id,
            targetType: target.targetType,
            targetId: target.targetId,
        },
    });

    revalidateFeedbackPaths(target.targetType, target.targetId);

    return NextResponse.json({success: true, feedback: null});
}
