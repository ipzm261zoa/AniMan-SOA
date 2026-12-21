import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {prisma} from "@/lib/prisma";
import {IdPromise} from "@/types/interfaces";

function getPublisherPayload(body: {name?: unknown; description?: unknown; links?: unknown}) {
    return {
        name: String(body.name || "").trim(),
        description: toNullableString(typeof body.description === "string" ? body.description : null),
        links: toNullableString(typeof body.links === "string" ? body.links : null),
    };
}

export async function PATCH(request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.edit");
    if (adminError) return adminError;

    const {id} = await params;
    const publisherId = Number(id);
    const body = await request.json();
    const data = getPublisherPayload(body);

    if (!Number.isInteger(publisherId) || publisherId <= 0) {
        return NextResponse.json({error: "Некоректний ID видавництва"}, {status: 400});
    }

    if (!data.name) {
        return NextResponse.json({error: "Назва видавництва обов'язкова"}, {status: 400});
    }

    try {
        const publisher = await prisma.publishers.update({
            where: {id: publisherId},
            data,
        });

        return NextResponse.json({success: true, publisher});
    } catch (error) {
        console.error("Помилка оновлення видавництва:", error);
        return NextResponse.json({error: "Не вдалося оновити видавництво"}, {status: 500});
    }
}

export async function DELETE(_request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const {id} = await params;
    const publisherId = Number(id);

    if (!Number.isInteger(publisherId) || publisherId <= 0) {
        return NextResponse.json({error: "Некоректний ID видавництва"}, {status: 400});
    }

    try {
        await prisma.publishers.delete({where: {id: publisherId}});

        return NextResponse.json({success: true});
    } catch (error) {
        console.error("Помилка видалення видавництва:", error);
        return NextResponse.json({error: "Не вдалося видалити видавництво"}, {status: 500});
    }
}
