import {AiConfigError} from "@/lib/ai/config";
import {chatWithFallback} from "@/lib/ai/fallback";
import type {ResponseSchema} from "@/lib/ai/provider";
import {getFilteredMediaPreview, searchByTokens, searchByType} from "@/features/search/data/searchSources";
import {formatFilterVocabulary, getGenreVocabulary, type Genre} from "@/features/search/data/vocabulary";
import {isSearchEntityType, SEARCH_ENTITIES, type SearchEntityType, type SearchResult} from "@/features/search/types";
import type {AiCatalogSummary, AiRawFilters, AiResolvedBlock, AiSearchResult} from "@/features/search/ai-types";
import {cleanEntityName, keepAllowed, matchGenreIds, pickBestMatch, safeParseJson} from "@/features/search/aiParse";
import {aiFiltersToCatalogUrl, ANIME_EPISODE_RANGE_OPTIONS, YEAR_RANGE_OPTIONS, type CatalogFilters, type CatalogMediaType} from "@/lib/helpers/catalog";
import {ANIME_KIND_OPTIONS, ANIME_STATUS_OPTIONS, MANGA_KIND_OPTIONS, MANGA_STATUS_OPTIONS} from "@/lib/media/options";

const MAX_BLOCKS = 30;
const MAX_CARDS = 8;
const MAX_TEXT_LEN = 1200;
const MAX_FILTER_ENTITIES = 4;

const ENTITY_HINT = SEARCH_ENTITIES.map((entity) => `${entity.type} — ${entity.label.toLowerCase()}`).join("; ");
const YEAR_VALUES = YEAR_RANGE_OPTIONS.map((option) => option.value);
const ANIME_EPISODE_VALUES = ANIME_EPISODE_RANGE_OPTIONS.map((option) => option.value);
const ANIME_EPISODE_LABELS = new Map(ANIME_EPISODE_RANGE_OPTIONS.map((option) => [option.value, option.label]));
const ANIME_STATUS_VALUES = ANIME_STATUS_OPTIONS.map((option) => option.value);
const MANGA_STATUS_VALUES = MANGA_STATUS_OPTIONS.map((option) => option.value);
const ANIME_KIND_VALUES = ANIME_KIND_OPTIONS.map((option) => option.value);
const MANGA_KIND_VALUES = MANGA_KIND_OPTIONS.map((option) => option.value);

function buildSystemPrompt(vocabulary: string): string {
    return `Ти — асистент каталогу аніме та манги «AniMan». Користувач описує природною мовою, що шукає.

Поверни ЛИШЕ JSON: {"relevant": boolean, "message": string, "blocks": [...], "filters": {...}}.

Правила:
1. Якщо запит НЕ про аніме/мангу/персонажів/авторів/студії/видавництва — "relevant": false + коротка ввічлива відмова в "message".
2. КОНЦЕПТНИЙ запит (за сюжетом, описом персонажа, вайбом — «людина зі шрамом і мечем», «схоже на X») → назви конкретні твори/сутності у "blocks": {"type":"text","text":"..."} та {"type":"card","entityType":"...","name":"..."}. "entityType" — один із: ${ENTITY_HINT}. "name" — романдзі-латиниця, без року й дужок. Лише реальні твори.
3. АТРИБУТНИЙ запит (жанри/рік/статус/тип/кількість серій/студія/видавець/автор — «драма без романтики після 2020», «аніме з понад 30 серіями», «фільми студії MAPPA») → заповни "filters" і дай коротке "message". Картки тут не обовʼязкові.
   "filters": {"mediaType":"anime"|"manga", "genres":[], "excludeGenres":[], "statuses":[], "kinds":[], "years":[], "episodes":[], "studios":[], "publishers":[], "people":[]}.
   genres/excludeGenres/statuses/kinds/years/episodes — ЛИШЕ значення зі словника нижче (точні рядки; для "episodes" — short/medium/long, лише для anime; напр. «більше 30 серій» → "long"). studios/publishers/people — вільні назви.
4. Можна поєднати blocks і filters, якщо доречно. Будь стислим, українською.

Словник дозволених значень:
${vocabulary}`;
}

const RESPONSE_SCHEMA: ResponseSchema = {
    name: "ai_search",
    schema: {
        type: "object",
        additionalProperties: false,
        properties: {
            relevant: {type: "boolean"},
            message: {type: "string"},
            blocks: {
                type: "array",
                items: {
                    type: "object",
                    additionalProperties: false,
                    properties: {
                        type: {type: "string", enum: ["text", "card"]},
                        text: {type: "string"},
                        entityType: {type: "string", enum: SEARCH_ENTITIES.map((entity) => entity.type)},
                        name: {type: "string"},
                    },
                    required: ["type"],
                },
            },
            filters: {
                type: "object",
                additionalProperties: false,
                properties: {
                    mediaType: {type: "string", enum: ["anime", "manga"]},
                    genres: {type: "array", items: {type: "string"}},
                    excludeGenres: {type: "array", items: {type: "string"}},
                    statuses: {type: "array", items: {type: "string"}},
                    kinds: {type: "array", items: {type: "string"}},
                    years: {type: "array", items: {type: "string"}},
                    episodes: {type: "array", items: {type: "string"}},
                    studios: {type: "array", items: {type: "string"}},
                    publishers: {type: "array", items: {type: "string"}},
                    people: {type: "array", items: {type: "string"}},
                },
            },
        },
        required: ["relevant", "blocks"],
    },
};

function emptyCatalogFilters(): CatalogFilters {
    return {
        query: "",
        listStatuses: [],
        statuses: [],
        kinds: [],
        ratings: [],
        genreIds: [],
        genreMode: "all",
        excludeGenreIds: [],
        studioIds: [],
        publisherIds: [],
        peopleIds: [],
        yearRanges: [],
        episodeRanges: [],
        durationRanges: [],
        sort: "rating-desc",
    };
}

// Назви студій/видавництв/людей від моделі → реальні {id, title} нашої БД (через той самий резолвер, що й картки).
async function resolveEntities(type: SearchEntityType, names: string[]): Promise<{id: number; title: string}[]> {
    const out: {id: number; title: string}[] = [];
    const seen = new Set<number>();
    for (const name of names.slice(0, MAX_FILTER_ENTITIES)) {
        const trimmed = name.trim();
        if (trimmed.length < 2) {
            continue;
        }
        let matches = await searchByType(type, trimmed, 8);
        if (matches.length === 0) {
            matches = await searchByTokens(type, trimmed, 8);
        }
        const best = pickBestMatch(trimmed, matches);
        if (best && !seen.has(best.id)) {
            seen.add(best.id);
            out.push({id: best.id, title: best.title});
        }
    }
    return out;
}

// Резолв атрибутних фільтрів від моделі у посилання на відфільтрований каталог (+ людський підсумок).
async function resolveCatalog(rawFilters: AiRawFilters, genres: Genre[]): Promise<AiCatalogSummary | undefined> {
    const mediaType: CatalogMediaType = rawFilters.mediaType === "manga" ? "manga" : "anime";
    const genreById = new Map(genres.map((genre) => [genre.id, genre.name]));

    const genreIds = matchGenreIds(rawFilters.genres ?? [], genres);
    const excludeGenreIds = matchGenreIds(rawFilters.excludeGenres ?? [], genres);
    const statuses = keepAllowed(rawFilters.statuses ?? [], mediaType === "anime" ? ANIME_STATUS_VALUES : MANGA_STATUS_VALUES);
    const kinds = keepAllowed(rawFilters.kinds ?? [], mediaType === "anime" ? ANIME_KIND_VALUES : MANGA_KIND_VALUES);
    const years = keepAllowed(rawFilters.years ?? [], YEAR_VALUES);
    const episodes = mediaType === "anime" ? keepAllowed(rawFilters.episodes ?? [], ANIME_EPISODE_VALUES) : [];

    const studios = mediaType === "anime" ? await resolveEntities("studio", rawFilters.studios ?? []) : [];
    const publishers = mediaType === "manga" ? await resolveEntities("publisher", rawFilters.publishers ?? []) : [];
    const people = await resolveEntities("people", rawFilters.people ?? []);

    const hasAny =
        genreIds.length > 0 ||
        excludeGenreIds.length > 0 ||
        statuses.length > 0 ||
        kinds.length > 0 ||
        years.length > 0 ||
        episodes.length > 0 ||
        studios.length > 0 ||
        publishers.length > 0 ||
        people.length > 0;

    if (!hasAny) {
        return undefined;
    }

    const filters = emptyCatalogFilters();
    filters.genreIds = genreIds;
    // AI витягує жанри нечітко й часто дає кілька, тож для них беремо АБО (any), щоб не над-звужувати видачу до порожньої.
    filters.genreMode = "any";
    filters.excludeGenreIds = excludeGenreIds;
    filters.statuses = statuses;
    filters.kinds = kinds;
    filters.yearRanges = years;
    filters.episodeRanges = episodes;
    filters.studioIds = studios.map((studio) => studio.id);
    filters.publisherIds = publishers.map((publisher) => publisher.id);
    filters.peopleIds = people.map((person) => person.id);

    const parts: string[] = [];
    if (genreIds.length > 0) parts.push(`жанр: ${genreIds.map((id) => genreById.get(id)).filter(Boolean).join(", ")}`);
    if (excludeGenreIds.length > 0) parts.push(`без: ${excludeGenreIds.map((id) => genreById.get(id)).filter(Boolean).join(", ")}`);
    if (years.length > 0) parts.push(`рік: ${years.join(", ")}`);
    if (episodes.length > 0) parts.push(`серії: ${episodes.map((value) => ANIME_EPISODE_LABELS.get(value) ?? value).join(", ")}`);
    if (statuses.length > 0) parts.push(`статус: ${statuses.join(", ")}`);
    if (kinds.length > 0) parts.push(`тип: ${kinds.join(", ")}`);
    if (studios.length > 0) parts.push(`студія: ${studios.map((studio) => studio.title).join(", ")}`);
    if (publishers.length > 0) parts.push(`видавець: ${publishers.map((publisher) => publisher.title).join(", ")}`);
    if (people.length > 0) parts.push(`автор: ${people.map((person) => person.title).join(", ")}`);

    const results = await getFilteredMediaPreview(mediaType, filters, 6);

    return {
        mediaType,
        url: aiFiltersToCatalogUrl(filters, mediaType),
        summary: parts.join("; "),
        results,
    };
}

// Оркестрація AI-пошуку: один виклик LLM → концептні картки (резолв назв у БД) + опційні атрибутні фільтри → каталог.
export async function runAiSearch(query: string): Promise<AiSearchResult> {
    let genres: Genre[] = [];
    let result;

    try {
        genres = await getGenreVocabulary();
        const systemPrompt = buildSystemPrompt(formatFilterVocabulary(genres));
        result = await chatWithFallback(
            [
                {role: "system", content: systemPrompt},
                {role: "user", content: query},
            ],
            {responseSchema: RESPONSE_SCHEMA, temperature: 0.3, maxTokens: 1600},
        );
    } catch (error) {
        // Логуємо причину (видно у Vercel → Logs), інакше збій провайдерів неможливо діагностувати.
        console.error("[ai-search] LLM call failed:", error instanceof Error ? error.message : error);
        if (error instanceof AiConfigError) {
            return {relevant: false, message: "AI-пошук недоступний — не налаштований ключ OPENROUTER_API_KEY.", blocks: [], failed: true};
        }
        return {relevant: true, message: "AI-сервіс зараз недоступний. Спробуй трохи згодом.", blocks: [], failed: true};
    }

    if (process.env.AI_DEBUG) {
        console.error(`[ai raw] finish=${result.finishReason} len=${result.text.length}`);
        console.error(result.text);
    }

    const raw = safeParseJson(result.text);
    if (!raw) {
        console.error(`[ai-search] unparseable response from ${result.model} (finish=${result.finishReason}, len=${result.text.length})`);
        return {relevant: true, message: "Не вдалося розібрати відповідь AI — спробуй переформулювати запит.", blocks: [], model: result.model, failed: true};
    }

    if (!raw.relevant) {
        return {
            relevant: false,
            message: raw.message?.trim() || "Я допомагаю шукати лише аніме, мангу та повʼязані сутності (персонажі, люди, студії, видавництва).",
            blocks: [],
            model: result.model,
        };
    }

    const blocks: AiResolvedBlock[] = [];
    const seen = new Set<string>();
    let cards = 0;

    for (const block of (raw.blocks ?? []).slice(0, MAX_BLOCKS)) {
        if (!block || typeof block !== "object") {
            continue;
        }

        if (block.type === "text") {
            const text = typeof block.text === "string" ? block.text.trim() : "";
            if (text) {
                blocks.push({kind: "text", text: text.slice(0, MAX_TEXT_LEN)});
            }
            continue;
        }

        if (
            block.type === "card" &&
            cards < MAX_CARDS &&
            isSearchEntityType(block.entityType) &&
            typeof block.name === "string" &&
            block.name.trim().length >= 2
        ) {
            const rawName = block.name.trim();
            const cleaned = cleanEntityName(rawName);
            const queries = cleaned && cleaned !== rawName ? [cleaned, rawName] : [rawName];

            let pool: SearchResult[] = [];
            for (const candidate of queries) {
                if (candidate.length < 2) {
                    continue;
                }
                const matches = await searchByType(block.entityType, candidate, 8);
                if (matches.length > 0) {
                    pool = matches;
                    break;
                }
            }

            if (pool.length === 0) {
                pool = await searchByTokens(block.entityType, cleaned || rawName, 8);
            }

            const top = pickBestMatch(cleaned || rawName, pool);

            if (top) {
                const key = `${block.entityType}:${top.id}`;
                if (seen.has(key)) {
                    continue;
                }
                seen.add(key);
                cards += 1;
                blocks.push({kind: "card", entityType: block.entityType, result: top});
            } else {
                blocks.push({kind: "missing", entityType: block.entityType, name: cleaned || rawName});
            }
        }
    }

    const catalog = raw.filters ? await resolveCatalog(raw.filters, genres) : undefined;

    return {relevant: true, message: raw.message?.trim() || undefined, blocks, catalog, model: result.model};
}
