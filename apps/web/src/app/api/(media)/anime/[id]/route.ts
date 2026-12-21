import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import {IdPromise} from "@/types/interfaces";
import {buildUniqueTitleOrConditions, isValidateOnlyRequest, requireCapability, toNullableString} from "@/lib/helpers/api";
import {deleteCloudinaryImage} from "@/lib/helpers/cloudinary";
import {toMediaCharacterRelations} from "@/lib/helpers/mediaCharacters";
import {toMediaPeopleRelations} from "@/lib/helpers/mediaPeople";
import {
    getMediaRelationRewriteWhere,
    toMediaRelationCreateData,
    toMediaRelationRelations,
    validateMediaRelationRules,
} from "@/lib/helpers/mediaRelations";
import {buildMediaTitleAliases, getPrimaryNormalizedTitle, getReleaseYear} from "@/lib/helpers/mediaTitle";
import {validateExistingMediaRelationConflicts} from "@/lib/data/mediaRelations";

function buildDuplicateTitleWhere(body: Record<string, unknown>, animeId: number) {
    const rawTitleConditions = buildUniqueTitleOrConditions(body);
    const titleAliases = buildMediaTitleAliases(body);
    const normalizedTitles = titleAliases.map((alias) => alias.normalizedTitle);
    const releaseYear = getReleaseYear(body.dateRelease);

    const titleConditions = [
        ...rawTitleConditions,
        ...(normalizedTitles.length > 0
            ? [
                {normalizedTitle: {in: normalizedTitles}},
                {titleAliases: {some: {normalizedTitle: {in: normalizedTitles}}}},
            ]
            : []),
    ];

    if (titleConditions.length === 0) return null;

    return {
        kind: String(body.kind || ""),
        OR: titleConditions,
        NOT: {id: animeId},
        ...(releaseYear
            ? {
                dateRelease: {
                    gte: new Date(Date.UTC(releaseYear, 0, 1)),
                    lt: new Date(Date.UTC(releaseYear + 1, 0, 1)),
                },
            }
            : {}),
    };
}

export async function PATCH(request: Request, { params }: IdPromise) {
    const adminError = await requireCapability("content.edit");
    if (adminError) return adminError;

    const { id } = await params;
    const animeId = Number(id);
    const body = await request.json();
    const { genreIds = [] } = body;
    const characterRelations = toMediaCharacterRelations(body.characters);
    const peopleRelations = toMediaPeopleRelations(body.staff);
    const mediaRelations = toMediaRelationRelations(body.relations, {id: animeId, type: "anime"});
    const validateOnly = isValidateOnlyRequest(request);
    const relationError = validateMediaRelationRules(mediaRelations, {id: animeId, type: "anime"});

    if (relationError) {
        return NextResponse.json({error: relationError}, {status: 400});
    }

    try {
        const duplicateWhere = buildDuplicateTitleWhere(body, animeId);

        if (duplicateWhere) {
            const duplicateAnime = await prisma.anime.findFirst({
                where: duplicateWhere,
            });
            if (duplicateAnime) {
                return NextResponse.json(
                    { error: "Аніме з такою назвою, типом і роком вже існує в базі." },
                    { status: 400 }
                );
            }
        }

        const relationConflict = await validateExistingMediaRelationConflicts(
            {id: animeId, type: "anime"},
            mediaRelations,
        );
        if (relationConflict) {
            return NextResponse.json({error: relationConflict}, {status: 400});
        }

        if (validateOnly) {
            return NextResponse.json({ success: true });
        }

        const previousAnime = await prisma.anime.findUnique({
            where: { id: animeId },
            select: { imageUrl: true },
        });

        await prisma.animeGenreOnAnime.deleteMany({ where: { animeId } });
        if (Array.isArray(genreIds) && genreIds.length > 0) {
            await prisma.animeGenreOnAnime.createMany({
                data: genreIds.map((genreId: number) => ({ animeId, genreId })),
            });
        }

        await prisma.characterOnAnime.deleteMany({ where: { animeId } });
        if (characterRelations.length > 0) {
            await prisma.characterOnAnime.createMany({
                data: characterRelations.map((item) => ({
                    animeId,
                    characterId: item.characterId,
                    role: item.role,
                })),
            });
        }

        await prisma.peopleOnAnime.deleteMany({ where: { animeId } });
        if (peopleRelations.length > 0) {
            await prisma.peopleOnAnime.createMany({
                data: peopleRelations.map((item) => ({
                    animeId,
                    peopleId: item.peopleId,
                    roleType: item.roleType,
                    note: item.note,
                })),
            });
        }

        await prisma.mediaRelation.deleteMany({where: getMediaRelationRewriteWhere({id: animeId, type: "anime"})});
        if (mediaRelations.length > 0) {
            await prisma.mediaRelation.createMany({
                data: toMediaRelationCreateData({id: animeId, type: "anime"}, mediaRelations),
            });
        }

        const nextImageUrl = toNullableString(body.imageUrl);
        const anime = await prisma.anime.update({
            where: { id: animeId },
            data: {
                titleUa: toNullableString(body.titleUa),
                titleRomaji: body.titleRomaji,
                titleEn: toNullableString(body.titleEn),
                titleJp: toNullableString(body.titleJp),
                normalizedTitle: getPrimaryNormalizedTitle(body),
                description: toNullableString(body.description),
                kind: body.kind,
                episodes: body.episodes,
                duration: body.duration,
                status: body.status,
                dateRelease: body.dateRelease ? new Date(body.dateRelease) : undefined,
                imageUrl: nextImageUrl,
                rating: toNullableString(body.rating),
                studioId: body.studioId,
            },
            include: { genres: { include: { genre: true } } },
        });

        const titleAliases = buildMediaTitleAliases(body);
        await prisma.mediaTitleAlias.deleteMany({where: {animeId}});
        if (titleAliases.length > 0) {
            await prisma.mediaTitleAlias.createMany({
                data: titleAliases.map((alias) => ({
                    ...alias,
                    animeId,
                })),
            });
        }

        if (previousAnime?.imageUrl && previousAnime.imageUrl !== nextImageUrl) {
            try {
                await deleteCloudinaryImage(previousAnime.imageUrl);
            } catch (error) {
                console.error('Не вдалося видалити старе зображення Cloudinary:', error);
            }
        }

        return NextResponse.json({ success: true, anime });
    } catch (e) {
        console.error('Помилка оновлення:', e);
        return NextResponse.json({ error: 'Не вдалося оновити аніме' }, { status: 500 });
    }
}

export async function DELETE(request: Request, { params }: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const { id } = await params;
    const animeId = Number(id);

    try {
        const anime = await prisma.anime.findUnique({
            where: { id: animeId },
            select: { imageUrl: true },
        });

        await prisma.animeGenreOnAnime.deleteMany({ where: { animeId } });
        await prisma.anime.delete({ where: { id: animeId } });

        if (anime?.imageUrl) {
            try {
                await deleteCloudinaryImage(anime.imageUrl);
            } catch (error) {
                console.error('Не вдалося видалити зображення Cloudinary:', error);
            }
        }

        return NextResponse.json({ success: true });
    } catch (e) {
        console.error('Помилка видалення:', e);
        return NextResponse.json({ error: 'Не вдалося видалити аніме' }, { status: 500 });
    }
}
