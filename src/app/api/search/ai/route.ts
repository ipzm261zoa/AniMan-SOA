import {NextResponse} from "next/server";
import {getCurrentUser} from "@/lib/auth";
import {prisma} from "@/lib/prisma";
import {canUseAiSearch} from "@/lib/ai/gating";
import {checkAiRateLimit, getAiRateStatus} from "@/lib/ai/rateLimit";
import {runAiSearch} from "@/features/search/data/aiSearch";
import {isCacheableAiResult} from "@/features/search/aiParse";
import type {AiSearchResult} from "@/features/search/ai-types";

const MIN_QUERY = 2;
const MAX_QUERY = 300;
const CACHE_WINDOW_MS = 60 * 60 * 1000; // 1 година

export async function POST(request: Request) {
    const user = await getCurrentUser();
    if (!user || !canUseAiSearch(user)) {
        return NextResponse.json({error: "AI-пошук доступний лише після входу."}, {status: 401});
    }

    let body: unknown;
    try {
        body = await request.json();
    } catch {
        return NextResponse.json({error: "invalid body"}, {status: 400});
    }

    const rawQuery = (body as {query?: unknown})?.query;
    const query = typeof rawQuery === "string" ? rawQuery.trim() : "";
    if (query.length < MIN_QUERY || query.length > MAX_QUERY) {
        return NextResponse.json({error: `Запит має бути від ${MIN_QUERY} до ${MAX_QUERY} символів.`}, {status: 400});
    }

    // Кеш: той самий запит цього користувача за останню годину — повертаємо без виклику LLM.
    const cachedRow = await prisma.searchQueryLog.findFirst({
        where: {userId: user.id, mode: "AI", query, createdAt: {gte: new Date(Date.now() - CACHE_WINDOW_MS)}},
        orderBy: {createdAt: "desc"},
    });

    const cached = cachedRow?.interpretedFilters as unknown as AiSearchResult | null | undefined;
    if (cached && isCacheableAiResult(cached)) {
        const rateStatus = await getAiRateStatus(user.id);
        return NextResponse.json({...cached, cached: true, rateStatus});
    }

    // Ліміт — лише для реальних (не кешованих) запитів.
    const limit = await checkAiRateLimit(user.id);
    if (!limit.ok) {
        const message =
            limit.reason === "minute"
                ? "Забагато запитів. Спробуй за хвилину."
                : limit.reason === "day"
                  ? "Денний ліміт AI-пошуку вичерпано. Спробуй пізніше."
                  : "AI-пошук тимчасово перевантажений. Спробуй трохи згодом.";
        const rateStatus = await getAiRateStatus(user.id);
        return NextResponse.json({error: message, rateStatus}, {status: 429});
    }

    // Резервуємо слот ДО виклику LLM: рядок з'являється одразу, тож паралельні/швидкі
    // запити враховуються в лімітах ще до завершення цього (закриває гонку «вийшов за ліміт»).
    const reserved = await prisma.searchQueryLog.create({
        data: {userId: user.id, mode: "AI", query},
    });

    const result = await runAiSearch(query);

    if (result.failed) {
        if (result.model) {
            // AI відповів, але непридатно: запит рахується в ліміт, але без результату — щоб не потрапив у кеш.
            await prisma.searchQueryLog.update({where: {id: reserved.id}, data: {resultCount: 0, aiModel: result.model}});
        } else {
            // Жоден провайдер не відповів — не списуємо спробу з ліміту користувача.
            await prisma.searchQueryLog.delete({where: {id: reserved.id}});
        }
        const rateStatus = await getAiRateStatus(user.id);
        return NextResponse.json({...result, rateStatus});
    }

    const resultCount = result.blocks.filter((block) => block.kind === "card").length;

    await prisma.searchQueryLog.update({
        where: {id: reserved.id},
        data: {
            interpretedFilters: JSON.parse(JSON.stringify(result)),
            resultCount,
            aiModel: result.model ?? null,
        },
    });

    const rateStatus = await getAiRateStatus(user.id);
    return NextResponse.json({...result, rateStatus});
}
