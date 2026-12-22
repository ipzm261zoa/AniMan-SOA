import {isRecommendationFeedbackAction, type MediaRef} from "@animan/contracts";
import {revalidatePath} from "next/cache";
import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {recommendationClient} from "@/lib/services/recommendationClient";
import {withServiceErrors} from "@/lib/services/serviceErrorResponse";

type FeedbackBody = {
    type?: unknown;
    mediaId?: unknown;
    action?: unknown;
};

async function mediaExists({type, id}: MediaRef) {
    const query = {where: {id}, select: {id: true}};

    return Boolean(type === "anime" ? await prisma.anime.findUnique(query) : await prisma.manga.findUnique(query));
}

function revalidateFeedbackPaths({type, id}: MediaRef) {
    revalidatePath("/recommendations");
    revalidatePath("/recommendations/anime");
    revalidatePath("/recommendations/manga");
    revalidatePath(`/${type}/${id}`);
}

function parseTarget({type, mediaId}: FeedbackBody): MediaRef | null {
    const id = Number(mediaId);

    return (type === "anime" || type === "manga") && Number.isInteger(id) && id > 0 ? {type, id} : null;
}

export async function POST(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = (await request.json()) as FeedbackBody;
    const target = parseTarget(body);
    const {action} = body;

    if (!target || !isRecommendationFeedbackAction(action)) {
        return NextResponse.json({error: "Некоректний feedback"}, {status: 400});
    }

    if (!await mediaExists(target)) {
        return NextResponse.json({error: "Твір не знайдено"}, {status: 404});
    }

    return withServiceErrors(async () => {
        await recommendationClient.setFeedback(user.id, target, {action});
        revalidateFeedbackPaths(target);

        return NextResponse.json({success: true, feedback: {action}});
    });
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const target = parseTarget((await request.json()) as FeedbackBody);

    if (!target) {
        return NextResponse.json({error: "Некоректний feedback"}, {status: 400});
    }

    return withServiceErrors(async () => {
        await recommendationClient.removeFeedback(user.id, target);
        revalidateFeedbackPaths(target);

        return NextResponse.json({success: true, feedback: null});
    });
}
