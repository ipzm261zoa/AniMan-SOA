import type {AiRateStatus, AiRawBlock, AiRawFilters, AiRawResponse, AiSearchResult} from "@/features/search/ai-types";
import type {SearchResult} from "@/features/search/types";

// Чи можна віддавати результат AI-пошуку з кешу. Збої не кешуємо, щоб повторний запит знову йшов до AI.
// Старі записи без прапора `failed` розпізнаємо за ознакою збою: relevant=true і жодного блоку.
export function isCacheableAiResult(result: AiSearchResult): boolean {
    if (result.failed) {
        return false;
    }

    return result.relevant === false || (result.blocks?.length ?? 0) > 0;
}

// Готує дані для індикатора квоти: текст «used/max» і прапор досягнення ліміту (для кольору).
export function rateStatusView(status: AiRateStatus) {
    return {
        userText: `${status.userDay}/${status.userDayMax}`,
        userAtLimit: status.userDay >= status.userDayMax,
        globalText: `${status.globalDay}/${status.globalDayMax}`,
        globalAtLimit: status.globalDay >= status.globalDayMax,
    };
}

// Захищений парсинг відповіді LLM: знімає markdown-огорожі, дістає перший {...},
// валідує, що це обʼєкт з булевим `relevant`. Повертає null, якщо розібрати не вдалось.
export function safeParseJson(text: string): AiRawResponse | null {
    const cleaned = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/i, "").trim();

    const tryParse = (value: string): unknown => {
        try {
            return JSON.parse(value);
        } catch {
            return null;
        }
    };

    let data = tryParse(cleaned);
    if (data === null) {
        const start = cleaned.indexOf("{");
        const end = cleaned.lastIndexOf("}");
        if (start >= 0 && end > start) {
            data = tryParse(cleaned.slice(start, end + 1));
        }
    }

    if (!data || typeof data !== "object") {
        return null;
    }

    const obj = data as Record<string, unknown>;
    if (typeof obj.relevant !== "boolean") {
        return null;
    }

    return {
        relevant: obj.relevant,
        message: typeof obj.message === "string" ? obj.message : undefined,
        blocks: Array.isArray(obj.blocks) ? (obj.blocks as AiRawBlock[]) : [],
        filters: obj.filters && typeof obj.filters === "object" ? (obj.filters as AiRawFilters) : undefined,
    };
}

// Прибирає хвостові уточнення в дужках із назви («Berserk (1997)» → «Berserk»).
export function cleanEntityName(name: string): string {
    return name.replace(/\s*\([^)]*\)\s*$/u, "").trim();
}

// Токени імені для fallback-пошуку: слова без пунктуації, без одиночних ініціалів («D.»).
// Дає змогу знайти «Monkey D. Luffy», коли в БД він збережений як «Luffy Monkey».
export function nameTokens(value: string): string[] {
    return value
        .split(/\s+/)
        .map((token) => token.replace(/[^\p{L}\p{N}]+/gu, ""))
        .filter((token) => token.length >= 2);
}

// Нормалізація для порівняння назв: нижній регістр, ґ→г, без діакритики й пунктуації.
export function normalizeName(value: string): string {
    return value
        .toLowerCase()
        .replace(/ґ/g, "г")
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .replace(/[^\p{L}\p{N}]+/gu, " ")
        .trim();
}

// Схожість назви від моделі до кандидата з БД (0..100): точний збіг > префікс > входження > спільні токени.
export function scoreCandidate(name: string, candidate: SearchResult): number {
    const target = normalizeName(name);
    if (!target) {
        return 0;
    }

    const tokens = new Set(target.split(" ").filter(Boolean));
    let best = 0;

    for (const raw of [candidate.title, candidate.subtitle]) {
        if (!raw) {
            continue;
        }
        const value = normalizeName(raw);
        if (!value) {
            continue;
        }

        if (value === target) {
            best = Math.max(best, 100);
        } else if (value.startsWith(target) || target.startsWith(value)) {
            best = Math.max(best, 80);
        } else if (value.includes(target) || target.includes(value)) {
            best = Math.max(best, 60);
        } else {
            const overlap = value.split(" ").filter((token) => tokens.has(token)).length;
            if (overlap > 0) {
                best = Math.max(best, 20 + overlap * 10);
            }
        }
    }

    return best;
}

// Обирає найкращого кандидата за схожістю назви; null, якщо нічого пристойного (поріг 20).
export function pickBestMatch(name: string, candidates: SearchResult[]): SearchResult | null {
    let best: SearchResult | null = null;
    let bestScore = 0;

    for (const candidate of candidates) {
        const value = scoreCandidate(name, candidate);
        if (value > bestScore) {
            bestScore = value;
            best = candidate;
        }
    }

    return bestScore >= 20 ? best : null;
}

// Перетворює назви жанрів від моделі на id за словником (нормалізоване порівняння).
export function matchGenreIds(names: string[], genres: {id: number; name: string}[]): number[] {
    const byName = new Map(genres.map((genre) => [normalizeName(genre.name), genre.id]));
    const ids: number[] = [];
    for (const name of names) {
        const id = byName.get(normalizeName(name));
        if (id !== undefined && !ids.includes(id)) {
            ids.push(id);
        }
    }
    return ids;
}

// Лишає лише значення зі списку дозволених, повертаючи канонічний регістр (case-insensitive).
export function keepAllowed(values: string[], allowed: string[]): string[] {
    const out: string[] = [];
    for (const value of values) {
        const canonical = allowed.find((option) => option.toLowerCase() === value.toLowerCase());
        if (canonical && !out.includes(canonical)) {
            out.push(canonical);
        }
    }
    return out;
}
