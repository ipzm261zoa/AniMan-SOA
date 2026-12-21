import {prisma} from "@/lib/prisma";
import {normalizeExclusionGenreIds} from "@/features/recommendations/data/recommendationExclusions";

// Зберігаємо і завантажуємо жанри, які користувач хоче не бачити у рекомендаціях.
export async function getUserExcludedGenreIds(userId: string): Promise<number[]> {
    const rows = await prisma.userContentExclusion.findMany({
        where: {userId, kind: "GENRE"},
        select: {refId: true},
        orderBy: {refId: "asc"},
    });

    return rows.map((row) => row.refId);
}

/// Оновлює список заблокованих жанрів користувача: видаляє старі та зберігає нові. Повертає очищений список.
export async function setUserExcludedGenres(userId: string, genreIds: readonly number[]): Promise<number[]> {
    const normalized = normalizeExclusionGenreIds(genreIds);

    await prisma.$transaction([
        prisma.userContentExclusion.deleteMany({where: {userId, kind: "GENRE"}}),
        ...(normalized.length > 0
            ? [
                prisma.userContentExclusion.createMany({
                    data: normalized.map((refId) => ({userId, kind: "GENRE" as const, refId})),
                    skipDuplicates: true,
                }),
            ]
            : []),
    ]);

    return normalized;
}
