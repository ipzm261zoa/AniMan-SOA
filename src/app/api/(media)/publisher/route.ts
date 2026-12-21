import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {prisma} from "@/lib/prisma";

function getPublisherPayload(body: {name?: unknown; description?: unknown; links?: unknown}) {
    return {
        name: String(body.name || "").trim(),
        description: toNullableString(typeof body.description === "string" ? body.description : null),
        links: toNullableString(typeof body.links === "string" ? body.links : null),
    };
}

export async function GET() {
    try {
        const publishers = await prisma.publishers.findMany({
            orderBy: {name: "asc"},
            include: {
                _count: {
                    select: {
                        mangas: true,
                    },
                },
            },
        });

        return NextResponse.json(publishers);
    } catch (error) {
        console.error("Помилка при отриманні видавництв:", error);
        return NextResponse.json({error: "Не вдалося отримати видавництва"}, {status: 500});
    }
}

export async function POST(request: Request) {
    const adminError = await requireCapability("content.create");
    if (adminError) return adminError;

    const body = await request.json();
    const data = getPublisherPayload(body);

    if (!data.name) {
        return NextResponse.json({error: "Назва видавництва обов'язкова"}, {status: 400});
    }

    try {
        const publisher = await prisma.publishers.create({data});

        return NextResponse.json({success: true, publisher});
    } catch (error) {
        console.error("Помилка створення видавництва:", error);
        return NextResponse.json({error: "Не вдалося створити видавництво"}, {status: 500});
    }
}
