import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {prisma} from "@/lib/prisma";

function getStudioPayload(body: {name?: unknown; logoUrl?: unknown; description?: unknown; links?: unknown}) {
    return {
        name: String(body.name || "").trim(),
        logoUrl: toNullableString(typeof body.logoUrl === "string" ? body.logoUrl : null),
        description: toNullableString(typeof body.description === "string" ? body.description : null),
        links: toNullableString(typeof body.links === "string" ? body.links : null),
    };
}

export async function GET() {
    try {
        const studios = await prisma.studios.findMany({
            orderBy: {name: "asc"},
            include: {
                _count: {
                    select: {
                        animes: true,
                    },
                },
            },
        });

        return NextResponse.json(studios);
    } catch (error) {
        console.error("Помилка при отриманні студій:", error);
        return NextResponse.json({error: "Не вдалося отримати студії"}, {status: 500});
    }
}

export async function POST(request: Request) {
    const adminError = await requireCapability("content.create");
    if (adminError) return adminError;

    const body = await request.json();
    const data = getStudioPayload(body);

    if (!data.name) {
        return NextResponse.json({error: "Назва студії обов'язкова"}, {status: 400});
    }

    try {
        const studio = await prisma.studios.create({data});

        return NextResponse.json({success: true, studio});
    } catch (error) {
        console.error("Помилка створення студії:", error);
        return NextResponse.json({error: "Не вдалося створити студію"}, {status: 500});
    }
}
