import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {IdPromise} from "@/types/interfaces";
import {isAnimeListStatus, toNonNegativeInt, toOptionalNumber} from "@/lib/helpers/mediaList";

function validateScore(value: unknown) {
    const score = toOptionalNumber(value);

    if (score === null) {
        return null;
    }

    return score >= 1 && score <= 10 ? score : undefined;
}

export async function GET(request: Request, {params}: IdPromise) {
    const user = await getCurrentUser();

    const {id} = await params;
    const animeId = Number(id);

    if (!Number.isInteger(animeId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    if (!user) {
        return NextResponse.json({listItem: null});
    }

    const listItem = await prisma.userAnimeList.findUnique({
        where: {
            userId_animeId: {
                userId: user.id,
                animeId,
            },
        },
        select: {
            status: true,
            episodes: true,
            score: true,
            note: true,
            createdAt: true,
            updatedAt: true,
        },
    });

    return NextResponse.json({listItem});
}

export async function PUT(request: Request, {params}: IdPromise) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {id} = await params;
    const animeId = Number(id);

    if (!Number.isInteger(animeId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    const body = await request.json();

    if (!isAnimeListStatus(body.status)) {
        return NextResponse.json({error: "Некоректний статус"}, {status: 400});
    }

    const score = validateScore(body.score);

    if (score === undefined) {
        return NextResponse.json({error: "Оцінка має бути від 1 до 10"}, {status: 400});
    }

    const episodes = toNonNegativeInt(body.episodes);
    const note = typeof body.note === "string" && body.note.trim() !== "" ? body.note.trim() : null;
    const anime = await prisma.anime.findUnique({
        where: {id: animeId},
        select: {episodes: true},
    });

    if (!anime) {
        return NextResponse.json({error: "Аніме не знайдено"}, {status: 404});
    }

    if (anime.episodes !== null && episodes > anime.episodes) {
        return NextResponse.json({error: `Кількість епізодів не може бути більшою за ${anime.episodes}`}, {status: 400});
    }

    const listItem = await prisma.userAnimeList.upsert({
        where: {
            userId_animeId: {
                userId: user.id,
                animeId,
            },
        },
        create: {
            userId: user.id,
            animeId,
            status: body.status,
            episodes,
            score,
            note,
        },
        update: {
            status: body.status,
            episodes,
            score,
            note,
        },
    });

    return NextResponse.json({success: true, listItem});
}

export async function DELETE(request: Request, {params}: IdPromise) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const {id} = await params;
    const animeId = Number(id);

    if (!Number.isInteger(animeId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    await prisma.userAnimeList.deleteMany({
        where: {
            userId: user.id,
            animeId,
        },
    });

    return NextResponse.json({success: true});
}
