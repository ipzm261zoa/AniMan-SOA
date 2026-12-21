import {Prisma} from "@/generated/prisma/client";
import type {EntityCatalogParams} from "@/features/catalog/helpers/entityCatalogParams";
import {prisma} from "@/lib/prisma";

// Та сама форма, що й getAllCharacters, щоб CharacterCard приймав items без змін.
const select = {
    id: true,
    nameUa: true,
    nameEn: true,
    nameJp: true,
    imageUrl: true,
    _count: {select: {animes: true, mangas: true}},
} satisfies Prisma.CharactersSelect;

type Pagination = {page: number; perPage: number};

export async function getCharacterCatalogPage(filters: EntityCatalogParams, pagination: Pagination) {
    // Пошук і фільтр типу комбінуємо через AND-з-OR — щоб не плутати верхньорівневі OR.
    const and: Prisma.CharactersWhereInput[] = [];

    if (filters.search) {
        and.push({
            OR: [
                {nameUa: {contains: filters.search, mode: "insensitive"}},
                {nameEn: {contains: filters.search, mode: "insensitive"}},
                {nameJp: {contains: filters.search, mode: "insensitive"}},
            ],
        });
    }

    if (filters.types.length > 0) {
        const typeOr: Prisma.CharactersWhereInput[] = [];
        if (filters.types.includes("anime")) typeOr.push({animes: {some: {}}});
        if (filters.types.includes("manga")) typeOr.push({mangas: {some: {}}});
        if (typeOr.length > 0) and.push({OR: typeOr});
    }

    const where: Prisma.CharactersWhereInput = and.length > 0 ? {AND: and} : {};

    const orderBy: Prisma.CharactersOrderByWithRelationInput[] =
        filters.sort === "appearances" ? [{animes: {_count: "desc"}}, {nameEn: "asc"}] : [{nameEn: "asc"}];

    const skip = (pagination.page - 1) * pagination.perPage;
    const [total, items] = await Promise.all([
        prisma.characters.count({where}),
        prisma.characters.findMany({where, orderBy, select, skip, take: pagination.perPage}),
    ]);

    return {
        items,
        total,
        page: pagination.page,
        perPage: pagination.perPage,
        totalPages: Math.max(1, Math.ceil(total / pagination.perPage)),
    };
}
