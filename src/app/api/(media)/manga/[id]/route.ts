import { prisma } from '@/lib/prisma';
import { NextResponse } from 'next/server';
import {IdPromise} from "@/types/interfaces";
import {
    buildUniqueTitleOrConditions,
    isValidateOnlyRequest,
    requireCapability,
    toNullableInt,
    toNullableString
} from "@/lib/helpers/api";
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

function buildDuplicateTitleWhere(body: Record<string, unknown>, mangaId: number) {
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
        NOT: {id: mangaId},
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
    const mangaId = Number(id);
    const body = await request.json();
    const { genreIds = [] } = body;
    const characterRelations = toMediaCharacterRelations(body.characters);
    const peopleRelations = toMediaPeopleRelations(body.staff);
    const mediaRelations = toMediaRelationRelations(body.relations, {id: mangaId, type: "manga"});
    const validateOnly = isValidateOnlyRequest(request);
    const relationError = validateMediaRelationRules(mediaRelations, {id: mangaId, type: "manga"});

    if (relationError) {
        return NextResponse.json({error: relationError}, {status: 400});
    }

    try {
        const duplicateWhere = buildDuplicateTitleWhere(body, mangaId);

        if (duplicateWhere) {
            const duplicateManga = await prisma.manga.findFirst({
                where: duplicateWhere,
            });
            if (duplicateManga) {
                return NextResponse.json(
                    { error: "Манга з такою назвою, типом і роком вже існує в базі." },
                    { status: 400 }
                );
            }
        }

        const relationConflict = await validateExistingMediaRelationConflicts(
            {id: mangaId, type: "manga"},
            mediaRelations,
        );
        if (relationConflict) {
            return NextResponse.json({error: relationConflict}, {status: 400});
        }

        if (validateOnly) {
            return NextResponse.json({ success: true });
        }

        const previousManga = await prisma.manga.findUnique({
            where: { id: mangaId },
            select: { imageUrl: true },
        });

        await prisma.mangaGenreOnManga.deleteMany({ where: { mangaId } });
        if (Array.isArray(genreIds) && genreIds.length > 0) {
            await prisma.mangaGenreOnManga.createMany({
                data: genreIds.map((genreId: number) => ({ mangaId, genreId })),
            });
        }

        await prisma.characterOnManga.deleteMany({ where: { mangaId } });
        if (characterRelations.length > 0) {
            await prisma.characterOnManga.createMany({
                data: characterRelations.map((item) => ({
                    mangaId,
                    characterId: item.characterId,
                    role: item.role,
                })),
            });
        }

        await prisma.peopleOnManga.deleteMany({ where: { mangaId } });
        if (peopleRelations.length > 0) {
            await prisma.peopleOnManga.createMany({
                data: peopleRelations.map((item) => ({
                    mangaId,
                    peopleId: item.peopleId,
                    roleType: item.roleType,
                    note: item.note,
                })),
            });
        }

        await prisma.mediaRelation.deleteMany({where: getMediaRelationRewriteWhere({id: mangaId, type: "manga"})});
        if (mediaRelations.length > 0) {
            await prisma.mediaRelation.createMany({
                data: toMediaRelationCreateData({id: mangaId, type: "manga"}, mediaRelations),
            });
        }

        const nextImageUrl = toNullableString(body.imageUrl);
        const manga = await prisma.manga.update({
            where: { id: mangaId },
            data: {
                titleUa: toNullableString(body.titleUa),
                titleRomaji: body.titleRomaji,
                titleEn: toNullableString(body.titleEn),
                titleJp: toNullableString(body.titleJp),
                normalizedTitle: getPrimaryNormalizedTitle(body),
                description: toNullableString(body.description),
                kind: body.kind,
                chapters: toNullableInt(body.chapters),
                volumes: toNullableInt(body.volumes),
                status: body.status,
                dateRelease: body.dateRelease ? new Date(body.dateRelease) : undefined,
                imageUrl: nextImageUrl,
                publisherId: body.publisherId,
            },
            include: { genres: { include: { genre: true } } },
        });

        const titleAliases = buildMediaTitleAliases(body);
        await prisma.mediaTitleAlias.deleteMany({where: {mangaId}});
        if (titleAliases.length > 0) {
            await prisma.mediaTitleAlias.createMany({
                data: titleAliases.map((alias) => ({
                    ...alias,
                    mangaId,
                })),
            });
        }

        if (previousManga?.imageUrl && previousManga.imageUrl !== nextImageUrl) {
            try {
                await deleteCloudinaryImage(previousManga.imageUrl);
            } catch (error) {
                console.error('Не вдалося видалити старе зображення Cloudinary:', error);
            }
        }

        return NextResponse.json({ success: true, manga });
    } catch (e) {
        console.error('Помилка оновлення:', e);
        return NextResponse.json({ error: 'Не вдалося оновити мангу' }, { status: 500 });
    }
}

export async function DELETE(request: Request, { params }: IdPromise) {
    const adminError = await requireCapability("content.delete");
    if (adminError) return adminError;

    const { id } = await params;
    const mangaId = Number(id);

    try {
        const manga = await prisma.manga.findUnique({
            where: { id: mangaId },
            select: { imageUrl: true },
        });

        await prisma.mangaGenreOnManga.deleteMany({ where: { mangaId } });
        await prisma.manga.delete({ where: { id: mangaId } });

        if (manga?.imageUrl) {
            try {
                await deleteCloudinaryImage(manga.imageUrl);
            } catch (error) {
                console.error('Не вдалося видалити зображення Cloudinary:', error);
            }
        }

        return NextResponse.json({ success: true });
    } catch (e) {
        console.error('Помилка видалення:', e);
        return NextResponse.json({ error: 'Не вдалося видалити мангу' }, { status: 500 });
    }
}
