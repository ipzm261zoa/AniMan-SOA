import { prisma } from '@/lib/prisma';

export async function getAllGenres() {
    return prisma.genre.findMany();
}

// Жанри, відсортовані за популярністю (скільки тайтлів їх має). Потрібно для онбордингу,
// щоб спершу показувати найрелевантніші жанри, а не весь довгий список одразу.
export async function getGenresByPopularity() {
    const genres = await prisma.genre.findMany({
        select: {
            id: true,
            name: true,
            _count: {select: {animes: true, mangas: true}},
        },
    });

    return genres
        .map((genre) => ({id: genre.id, name: genre.name, count: genre._count.animes + genre._count.mangas}))
        .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}