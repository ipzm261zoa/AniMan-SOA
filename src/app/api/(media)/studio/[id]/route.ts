import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {deleteCloudinaryImage} from "@/lib/helpers/cloudinary";
import {prisma} from "@/lib/prisma";
import {IdPromise} from "@/types/interfaces";

function getStudioPayload(body: {name?: unknown; logoUrl?: unknown; description?: unknown; links?: unknown}) {
    return {
        name: String(body.name || "").trim(),
        logoUrl: toNullableString(typeof body.logoUrl === "string" ? body.logoUrl : null),
        description: toNullableString(typeof body.description === "string" ? body.description : null),
        links: toNullableString(typeof body.links === "string" ? body.links : null),
    };
}

export async function PATCH(request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.edit");
    if (adminError) return adminError;

    const {id} = await params;
    const studioId = Number(id);
    const body = await request.json();
    const data = getStudioPayload(body);

    if (!Number.isInteger(studioId) || studioId <= 0) {
        return NextResponse.json({error: "Некоректний ID студії"}, {status: 400});
    }

    if (!data.name) {
        return NextResponse.json({error: "Назва студії обов'язкова"}, {status: 400});
    }

    try {
        const previousStudio = await prisma.studios.findUnique({
            where: {id: studioId},
            select: {logoUrl: true},
        });
        const studio = await prisma.studios.update({
            where: {id: studioId},
            data,
        });

        if (previousStudio?.logoUrl && previousStudio.logoUrl !== data.logoUrl) {
            try {
                await deleteCloudinaryImage(previousStudio.logoUrl);
            } catch (error) {
                console.error("Не вдалося видалити старий логотип Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true, studio});
    } catch (error) {
        console.error("Помилка оновлення студії:", error);
        return NextResponse.json({error: "Не вдалося оновити студію"}, {status: 500});
    }
}

export async function DELETE(_request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const {id} = await params;
    const studioId = Number(id);

    if (!Number.isInteger(studioId) || studioId <= 0) {
        return NextResponse.json({error: "Некоректний ID студії"}, {status: 400});
    }

    try {
        const studio = await prisma.studios.delete({
            where: {id: studioId},
            select: {
                logoUrl: true,
            },
        });

        if (studio.logoUrl) {
            try {
                await deleteCloudinaryImage(studio.logoUrl);
            } catch (error) {
                console.error("Не вдалося видалити логотип Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true});
    } catch (error) {
        console.error("Помилка видалення студії:", error);
        return NextResponse.json({error: "Не вдалося видалити студію"}, {status: 500});
    }
}
