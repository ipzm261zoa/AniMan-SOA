import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";

// Легка мапа списку поточного користувача: id → статус (для індикаторів «у списку» на картках).
export async function GET() {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({anime: {}, manga: {}});
    }

    const [animeList, mangaList] = await Promise.all([
        prisma.userAnimeList.findMany({where: {userId: user.id}, select: {animeId: true, status: true}}),
        prisma.userMangaList.findMany({where: {userId: user.id}, select: {mangaId: true, status: true}}),
    ]);

    const anime: Record<number, string> = {};
    for (const item of animeList) {
        anime[item.animeId] = item.status;
    }

    const manga: Record<number, string> = {};
    for (const item of mangaList) {
        manga[item.mangaId] = item.status;
    }

    return NextResponse.json({anime, manga});
}
