import {prisma} from "@/lib/prisma";
import type {AiHistoryItem} from "@/features/search/ai-types";

// Останні унікальні AI-запити користувача (для показу «Нещодавні» на сторінці AI-пошуку).
export async function getAiSearchHistory(userId: string, limit = 15): Promise<AiHistoryItem[]> {
    const rows = await prisma.searchQueryLog.findMany({
        distinct: ["query"],
        orderBy: {createdAt: "desc"},
        select: {id: true, query: true, resultCount: true, createdAt: true},
        take: limit,
        where: {userId, mode: "AI"},
    });

    return rows.map((row) => ({
        id: row.id,
        query: row.query,
        resultCount: row.resultCount,
        createdAt: row.createdAt.toISOString(),
    }));
}

export async function clearAiSearchHistory(userId: string): Promise<number> {
    const {count} = await prisma.searchQueryLog.deleteMany({where: {userId, mode: "AI"}});
    return count;
}
