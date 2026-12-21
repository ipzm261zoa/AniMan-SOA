import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {normalizePersonName} from "@/lib/helpers/personName";

export async function GET(request: Request) {
    const searchParams = new URL(request.url).searchParams;
    const query = searchParams.get("q")?.trim() ?? "";

    if (query.length < 2) {
        return NextResponse.json({characters: []});
    }

    const normalizedQuery = normalizePersonName(query);
    const characters = await prisma.characters.findMany({
        where: {
            OR: [
                {nameUa: {contains: query, mode: "insensitive"}},
                {nameEn: {contains: query, mode: "insensitive"}},
                {nameJp: {contains: query, mode: "insensitive"}},
                {normalizedName: {contains: normalizedQuery}},
                {aliases: {some: {normalizedName: {contains: normalizedQuery}}}},
            ],
        },
        orderBy: {
            nameEn: "asc",
        },
        select: {
            id: true,
            nameUa: true,
            nameEn: true,
            nameJp: true,
            imageUrl: true,
        },
        take: 10,
    });

    return NextResponse.json({characters});
}
