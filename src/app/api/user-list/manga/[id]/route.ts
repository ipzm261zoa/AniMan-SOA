import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {IdPromise} from "@/types/interfaces";
import {isMangaListStatus, toNonNegativeInt, toOptionalNumber} from "@/lib/helpers/mediaList";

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
    const mangaId = Number(id);

    if (!Number.isInteger(mangaId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    if (!user) {
        return NextResponse.json({listItem: null});
    }

    const listItem = await prisma.userMangaList.findUnique({
        where: {
            userId_mangaId: {
                userId: user.id,
                mangaId,
            },
        },
        select: {
            status: true,
            volumes: true,
            chapters: true,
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
    const mangaId = Number(id);

    if (!Number.isInteger(mangaId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    const body = await request.json();

    if (!isMangaListStatus(body.status)) {
        return NextResponse.json({error: "Некоректний статус"}, {status: 400});
    }

    const score = validateScore(body.score);

    if (score === undefined) {
        return NextResponse.json({error: "Оцінка має бути від 1 до 10"}, {status: 400});
    }

    const volumes = toNonNegativeInt(body.volumes);
    const chapters = toNonNegativeInt(body.chapters);
    const note = typeof body.note === "string" && body.note.trim() !== "" ? body.note.trim() : null;
    const manga = await prisma.manga.findUnique({
        where: {id: mangaId},
        select: {
            volumes: true,
            chapters: true,
        },
    });

    if (!manga) {
        return NextResponse.json({error: "Мангу не знайдено"}, {status: 404});
    }

    if (manga.volumes !== null && volumes > manga.volumes) {
        return NextResponse.json({error: `Кількість томів не може бути більшою за ${manga.volumes}`}, {status: 400});
    }

    if (manga.chapters !== null && chapters > manga.chapters) {
        return NextResponse.json({error: `Кількість розділів не може бути більшою за ${manga.chapters}`}, {status: 400});
    }

    const listItem = await prisma.userMangaList.upsert({
        where: {
            userId_mangaId: {
                userId: user.id,
                mangaId,
            },
        },
        create: {
            userId: user.id,
            mangaId,
            status: body.status,
            volumes,
            chapters,
            score,
            note,
        },
        update: {
            status: body.status,
            volumes,
            chapters,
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
    const mangaId = Number(id);

    if (!Number.isInteger(mangaId)) {
        return NextResponse.json({error: "Некоректний id"}, {status: 400});
    }

    await prisma.userMangaList.deleteMany({
        where: {
            userId: user.id,
            mangaId,
        },
    });

    return NextResponse.json({success: true});
}
