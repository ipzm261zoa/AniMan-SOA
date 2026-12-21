import {NextResponse} from "next/server";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {deleteCloudinaryImage} from "@/lib/helpers/cloudinary";
import {buildNameAliases, getPrimaryNormalizedName} from "@/lib/helpers/personName";
import {prisma} from "@/lib/prisma";
import {IdPromise} from "@/types/interfaces";

export async function PATCH(request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.edit");
    if (adminError) return adminError;

    const {id} = await params;
    const peopleId = Number(id);
    const body = await request.json();

    try {
        const previousPeople = await prisma.people.findUnique({
            where: {id: peopleId},
            select: {imageUrl: true},
        });
        const nextImageUrl = toNullableString(body.imageUrl);

        const people = await prisma.people.update({
            where: {id: peopleId},
            data: {
                nameUa: toNullableString(body.nameUa),
                nameEn: String(body.nameEn || "").trim(),
                nameJp: toNullableString(body.nameJp),
                normalizedName: getPrimaryNormalizedName(body),
                altName: toNullableString(body.altName),
                biography: toNullableString(body.biography),
                birthday: body.birthday ? new Date(body.birthday) : null,
                other: toNullableString(body.other),
                imageUrl: nextImageUrl,
            },
        });

        const aliases = buildNameAliases(body);
        await prisma.personAlias.deleteMany({where: {peopleId}});
        if (aliases.length > 0) {
            await prisma.personAlias.createMany({
                data: aliases.map((alias) => ({
                    ...alias,
                    peopleId,
                })),
            });
        }

        if (previousPeople?.imageUrl && previousPeople.imageUrl !== nextImageUrl) {
            try {
                await deleteCloudinaryImage(previousPeople.imageUrl);
            } catch (error) {
                console.error("Не вдалося видалити старе зображення Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true, people});
    } catch (error) {
        console.error("Помилка оновлення людини:", error);
        return NextResponse.json({error: "Не вдалося оновити людину"}, {status: 500});
    }
}

export async function DELETE(_request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const {id} = await params;
    const peopleId = Number(id);

    try {
        const people = await prisma.people.findUnique({
            where: {id: peopleId},
            select: {imageUrl: true},
        });

        await prisma.people.delete({where: {id: peopleId}});

        if (people?.imageUrl) {
            try {
                await deleteCloudinaryImage(people.imageUrl);
            } catch (error) {
                console.error("Не вдалося видалити зображення Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true});
    } catch (error) {
        console.error("Помилка видалення людини:", error);
        return NextResponse.json({error: "Не вдалося видалити людину"}, {status: 500});
    }
}
