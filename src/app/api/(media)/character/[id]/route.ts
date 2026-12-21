import {NextResponse} from "next/server";
import {toCharacterVoiceRelations} from "@/lib/helpers/characterVoices";
import {prisma} from "@/lib/prisma";
import {deleteCloudinaryImage} from "@/lib/helpers/cloudinary";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {buildNameAliases, getPrimaryNormalizedName} from "@/lib/helpers/personName";
import {IdPromise} from "@/types/interfaces";

export async function PATCH(request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.edit");
    if (adminError) return adminError;

    const {id} = await params;
    const characterId = Number(id);
    const body = await request.json();
    const voiceRelations = toCharacterVoiceRelations(body.voices);

    try {
        const previousCharacter = await prisma.characters.findUnique({
            where: {id: characterId},
            select: {imageUrl: true},
        });
        const nextImageUrl = toNullableString(body.imageUrl);

        const character = await prisma.characters.update({
            where: {id: characterId},
            data: {
                nameUa: toNullableString(body.nameUa),
                nameEn: String(body.nameEn || "").trim(),
                nameJp: toNullableString(body.nameJp),
                normalizedName: getPrimaryNormalizedName(body),
                altName: toNullableString(body.altName),
                biography: toNullableString(body.biography),
                birthday: body.birthday ? new Date(body.birthday) : null,
                imageUrl: nextImageUrl,
            },
        });

        const aliases = buildNameAliases(body);
        await prisma.characterAlias.deleteMany({where: {characterId}});
        if (aliases.length > 0) {
            await prisma.characterAlias.createMany({
                data: aliases.map((alias) => ({
                    ...alias,
                    characterId,
                })),
            });
        }

        await prisma.characterVoice.deleteMany({where: {characterId}});
        if (voiceRelations.length > 0) {
            await prisma.characterVoice.createMany({
                data: voiceRelations.map((voice) => ({
                    characterId,
                    peopleId: voice.peopleId,
                    language: voice.language,
                    note: voice.note,
                })),
            });
        }

        if (previousCharacter?.imageUrl && previousCharacter.imageUrl !== nextImageUrl) {
            try {
                await deleteCloudinaryImage(previousCharacter.imageUrl);
            } catch (error) {
                console.error("Не вдалося видалити старе зображення Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true, character});
    } catch (error) {
        console.error("Помилка оновлення персонажа:", error);
        return NextResponse.json({error: "Не вдалося оновити персонажа"}, {status: 500});
    }
}

export async function DELETE(_request: Request, {params}: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const {id} = await params;
    const characterId = Number(id);

    try {
        const character = await prisma.characters.findUnique({
            where: {id: characterId},
            select: {imageUrl: true},
        });

        await prisma.characters.delete({where: {id: characterId}});

        if (character?.imageUrl) {
            try {
                await deleteCloudinaryImage(character.imageUrl);
            } catch (error) {
                console.error("Не вдалося видалити зображення Cloudinary:", error);
            }
        }

        return NextResponse.json({success: true});
    } catch (error) {
        console.error("Помилка видалення персонажа:", error);
        return NextResponse.json({error: "Не вдалося видалити персонажа"}, {status: 500});
    }
}
