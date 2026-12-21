import type {Prisma} from "@/generated/prisma/client";
import type {EntityCatalogParams} from "@/features/catalog/helpers/entityCatalogParams";
import {ROLE_TYPE_ORDER, type RoleType} from "@/features/people/data/roleMapping";
import {prisma} from "@/lib/prisma";

function isRoleType(value: string): value is RoleType {
    return (ROLE_TYPE_ORDER as string[]).includes(value);
}

// Та сама форма, що й getAllPeople, щоб PeopleCard приймав items без змін.
const select = {
    id: true,
    nameUa: true,
    nameEn: true,
    nameJp: true,
    imageUrl: true,
    _count: {select: {animeWorks: true, mangaWorks: true, voiceRoles: true}},
} satisfies Prisma.PeopleSelect;

type Pagination = {page: number; perPage: number};

export async function getPeopleCatalogPage(filters: EntityCatalogParams, pagination: Pagination) {
    // Пошук і фільтр типу комбінуємо через AND-з-OR — щоб не плутати верхньорівневі OR.
    const and: Prisma.PeopleWhereInput[] = [];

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
        const typeOr: Prisma.PeopleWhereInput[] = [];
        for (const type of filters.types) {
            if (type === "voice") {
                typeOr.push({voiceRoles: {some: {}}});
            } else if (isRoleType(type)) {
                typeOr.push({OR: [{animeWorks: {some: {roleType: type}}}, {mangaWorks: {some: {roleType: type}}}]});
            }
        }
        if (typeOr.length > 0) and.push({OR: typeOr});
    }

    const where: Prisma.PeopleWhereInput = and.length > 0 ? {AND: and} : {};

    const orderBy: Prisma.PeopleOrderByWithRelationInput[] =
        filters.sort === "works" ? [{animeWorks: {_count: "desc"}}, {nameEn: "asc"}] : [{nameEn: "asc"}];

    const skip = (pagination.page - 1) * pagination.perPage;
    const [total, items] = await Promise.all([
        prisma.people.count({where}),
        prisma.people.findMany({where, orderBy, select, skip, take: pagination.perPage}),
    ]);

    return {
        items,
        total,
        page: pagination.page,
        perPage: pagination.perPage,
        totalPages: Math.max(1, Math.ceil(total / pagination.perPage)),
    };
}
