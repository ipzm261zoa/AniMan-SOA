import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import {
    buildUniqueTitleOrConditions,
    isValidateOnlyRequest,
    requireCapability,
    toNullableInt,
    toNullableString
} from "@/lib/helpers/api";
import {toMediaCharacterRelations} from "@/lib/helpers/mediaCharacters";
import {toMediaPeopleRelations} from "@/lib/helpers/mediaPeople";
import {toMediaRelationCreateData, toMediaRelationRelations, validateMediaRelationRules} from "@/lib/helpers/mediaRelations";
import {buildMediaTitleAliases, getPrimaryNormalizedTitle, getReleaseYear} from "@/lib/helpers/mediaTitle";
import {validateNewMediaRelationConflicts} from "@/lib/data/mediaRelations";

function buildDuplicateTitleWhere(body: Record<string, unknown>) {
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

export async function GET() {
    try {
        const allManga = await prisma.manga.findMany({
            include: {
                publishers: true,
            },
            orderBy: {
                id: 'asc',
            },
        });

        return NextResponse.json(allManga);
    } catch (error) {
        console.error('Помилка при отриманні всіх манги:', error);
        return NextResponse.json({ message: 'Щось пішло не так' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    const adminError = await requireCapability("content.create");
    if (adminError) return adminError;

    const body = await request.json();
    const { genreIds = [] } = body;
    const characterRelations = toMediaCharacterRelations(body.characters);
    const peopleRelations = toMediaPeopleRelations(body.staff);
    const mediaRelations = toMediaRelationRelations(body.relations, {type: "manga"});
    const validateOnly = isValidateOnlyRequest(request);
    const relationError = validateMediaRelationRules(mediaRelations, {type: "manga"});

    if (relationError) {
        return NextResponse.json({error: relationError}, {status: 400});
    }

    try {
        const duplicateWhere = buildDuplicateTitleWhere(body);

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

        const relationConflict = await validateNewMediaRelationConflicts(mediaRelations);
        if (relationConflict) {
            return NextResponse.json({error: relationConflict}, {status: 400});
        }

        if (validateOnly) {
            return NextResponse.json({ success: true });
        }

        const manga = await prisma.manga.create({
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
                imageUrl: toNullableString(body.imageUrl),
                publisherId: body.publisherId,
            },
        });

        const titleAliases = buildMediaTitleAliases(body);
        if (titleAliases.length > 0) {
            await prisma.mediaTitleAlias.createMany({
                data: titleAliases.map((alias) => ({
                    ...alias,
                    mangaId: manga.id,
                })),
            });
        }

        if (Array.isArray(genreIds) && genreIds.length > 0) {
            await prisma.mangaGenreOnManga.createMany({
                data: genreIds.map((genreId: number) => ({
                    mangaId: manga.id,
                    genreId,
                })),
            });
        }

        if (characterRelations.length > 0) {
            await prisma.characterOnManga.createMany({
                data: characterRelations.map((item) => ({
                    mangaId: manga.id,
                    characterId: item.characterId,
                    role: item.role,
                })),
            });
        }

        if (peopleRelations.length > 0) {
            await prisma.peopleOnManga.createMany({
                data: peopleRelations.map((item) => ({
                    mangaId: manga.id,
                    peopleId: item.peopleId,
                    roleType: item.roleType,
                    note: item.note,
                })),
            });
        }

        if (mediaRelations.length > 0) {
            await prisma.mediaRelation.createMany({
                data: toMediaRelationCreateData({id: manga.id, type: "manga"}, mediaRelations),
            });
        }

        const mangaWithGenres = await prisma.manga.findUnique({
            where: { id: manga.id },
            include: {
                genres: { include: { genre: true } },
            },
        });

        return NextResponse.json({ success: true, manga: mangaWithGenres });
    } catch (e) {
        console.error('Помилка створення:', e);
        return NextResponse.json({ error: 'Не вдалося створити мангу' }, { status: 500 });
    }
}
