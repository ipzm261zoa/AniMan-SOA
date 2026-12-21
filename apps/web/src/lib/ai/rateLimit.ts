import {prisma} from "@/lib/prisma";
import type {AiRateStatus} from "@/features/search/ai-types";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;

function intFromEnv(name: string, fallback: number): number {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

export type RateLimitResult = {ok: true} | {ok: false; reason: "minute" | "day" | "global"};

// Спільний (через БД) ліміт AI-пошуку — працює на serverless, де in-memory не годиться.
// Рахуємо по SearchQueryLog (кешовані відповіді нових записів не створюють → у ліміт не йдуть),
// тож викликати ЛИШЕ для реальних (не кешованих) запитів.
//
// Дефолти зважені на безкоштовну квоту OpenRouter (~100 запитів/добу на акаунт; +запас на fallback-ретраї).
// Усі пороги — через env:
//   AI_RATE_USER_PER_MIN  (12)  — антиспам сплеском від одного акаунта;
//   AI_RATE_USER_PER_DAY  (20)  — щоб один юзер не з'їв усю добову квоту;
//   AI_RATE_GLOBAL_PER_DAY (90) — глобальний breaker; постав під реальний денний ліміт свого акаунта.
export async function checkAiRateLimit(userId: string): Promise<RateLimitResult> {
    const userPerMin = intFromEnv("AI_RATE_USER_PER_MIN", 12);
    const userPerDay = intFromEnv("AI_RATE_USER_PER_DAY", 20);
    const globalPerDay = intFromEnv("AI_RATE_GLOBAL_PER_DAY", 90);
    const now = Date.now();
    const minuteAgo = new Date(now - MINUTE_MS);
    const dayAgo = new Date(now - DAY_MS);

    const [userMinute, userDay, globalDay] = await Promise.all([
        prisma.searchQueryLog.count({where: {userId, mode: "AI", createdAt: {gte: minuteAgo}}}),
        prisma.searchQueryLog.count({where: {userId, mode: "AI", createdAt: {gte: dayAgo}}}),
        prisma.searchQueryLog.count({where: {mode: "AI", createdAt: {gte: dayAgo}}}),
    ]);

    if (userMinute >= userPerMin) {
        return {ok: false, reason: "minute"};
    }
    if (userDay >= userPerDay) {
        return {ok: false, reason: "day"};
    }
    if (globalDay >= globalPerDay) {
        return {ok: false, reason: "global"};
    }
    return {ok: true};
}

// Поточний стан квоти (used/max) для індикатора в UI — ті самі лічильники й пороги, що й у checkAiRateLimit.
export async function getAiRateStatus(userId: string): Promise<AiRateStatus> {
    const userDayMax = intFromEnv("AI_RATE_USER_PER_DAY", 20);
    const globalDayMax = intFromEnv("AI_RATE_GLOBAL_PER_DAY", 90);
    const dayAgo = new Date(Date.now() - DAY_MS);

    const [userDay, globalDay] = await Promise.all([
        prisma.searchQueryLog.count({where: {userId, mode: "AI", createdAt: {gte: dayAgo}}}),
        prisma.searchQueryLog.count({where: {mode: "AI", createdAt: {gte: dayAgo}}}),
    ]);

    return {userDay, userDayMax, globalDay, globalDayMax};
}
