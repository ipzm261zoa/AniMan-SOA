import {NextResponse} from "next/server";
import {toCharacterVoiceRelations} from "@/lib/helpers/characterVoices";
import {prisma} from "@/lib/prisma";
import {requireCapability, toNullableString} from "@/lib/helpers/api";
import {buildNameAliases, getPrimaryNormalizedName} from "@/lib/helpers/personName";

export async function GET() {
    try {
        const characters = await prisma.characters.findMany({
            orderBy: {
                id: "asc",
            },
        });

        return NextResponse.json(characters);
    } catch (error) {
        console.error("Помилка при отриманні персонажів:", error);
        return NextResponse.json({error: "Не вдалося отримати персонажів"}, {status: 500});
    }
}

export async function POST(request: Request) {
    const adminError = await requireCapability("content.create");
    if (adminError) return adminError;

    const body = await request.json();
    const voiceRelations = toCharacterVoiceRelations(body.voices);

    try {
        const character = await prisma.characters.create({
            data: {
                nameUa: toNullableString(body.nameUa),
                nameEn: String(body.nameEn || "").trim(),
                nameJp: toNullableString(body.nameJp),
                normalizedName: getPrimaryNormalizedName(body),
                altName: toNullableString(body.altName),
                biography: toNullableString(body.biography),
                birthday: body.birthday ? new Date(body.birthday) : null,
                imageUrl: toNullableString(body.imageUrl),
            },
        });

        const aliases = buildNameAliases(body);
        if (aliases.length > 0) {
            await prisma.characterAlias.createMany({
                data: aliases.map((alias) => ({
                    ...alias,
                    characterId: character.id,
                })),
            });
        }

        if (voiceRelations.length > 0) {
            await prisma.characterVoice.createMany({
                data: voiceRelations.map((voice) => ({
                    characterId: character.id,
                    peopleId: voice.peopleId,
                    language: voice.language,
                    note: voice.note,
                })),
            });
        }

        return NextResponse.json({success: true, character});
    } catch (error) {
        console.error("Помилка створення персонажа:", error);
        return NextResponse.json({error: "Не вдалося створити персонажа"}, {status: 500});
    }
}
