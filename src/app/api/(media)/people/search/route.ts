import {NextResponse} from "next/server";
import {normalizePersonName} from "@/lib/helpers/personName";
import {prisma} from "@/lib/prisma";

export async function GET(request: Request) {
    const {searchParams} = new URL(request.url);
    const query = searchParams.get("q")?.trim() ?? "";
    const normalizedQuery = normalizePersonName(query);

    if (query.length < 2 || normalizedQuery.length < 2) {
        return NextResponse.json([]);
    }

    const people = await prisma.people.findMany({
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
        take: 10,
        select: {
            id: true,
            nameUa: true,
            nameEn: true,
            nameJp: true,
            imageUrl: true,
        },
    });

    return NextResponse.json(people);
}
