import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {buildNameAliases, getPrimaryNormalizedName} from "@/lib/helpers/personName";
import {prisma} from "@/lib/prisma";

export async function GET() {
    try {
        const people = await prisma.people.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return NextResponse.json(people);
    } catch (error) {
        console.error("Помилка при отриманні людей:", error);
        return NextResponse.json({error: "Не вдалося отримати людей"}, {status: 500});
    }
}

export async function POST(request: Request) {
    const adminError = await requireCapability("content.create");
    if (adminError) return adminError;

    const body = await request.json();

    try {
        const people = await prisma.people.create({
            data: {
                nameUa: toNullableString(body.nameUa),
                nameEn: String(body.nameEn || "").trim(),
                nameJp: toNullableString(body.nameJp),
                normalizedName: getPrimaryNormalizedName(body),
                altName: toNullableString(body.altName),
                biography: toNullableString(body.biography),
                birthday: body.birthday ? new Date(body.birthday) : null,
                other: toNullableString(body.other),
                imageUrl: toNullableString(body.imageUrl),
            },
        });

        const aliases = buildNameAliases(body);
        if (aliases.length > 0) {
            await prisma.personAlias.createMany({
                data: aliases.map((alias) => ({
                    ...alias,
                    peopleId: people.id,
                })),
            });
        }

        return NextResponse.json({success: true, people});
    } catch (error) {
        console.error("Помилка створення людини:", error);
        return NextResponse.json({error: "Не вдалося створити людину"}, {status: 500});
    }
}
