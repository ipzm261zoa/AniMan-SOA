import type {SearchEntityType, SearchResult} from "@/features/search/types";

// Блок, який повертає модель (до резолву імен у нашу БД).
export type AiRawBlock =
    | {type: "text"; text: string}
    | {type: "card"; entityType: SearchEntityType; name: string};

// Атрибутні фільтри, які модель витягує із запиту (значення-назви; резолвляться на сервері).
export type AiRawFilters = {
    mediaType?: "anime" | "manga";
    genres?: string[];
    excludeGenres?: string[];
    studios?: string[];
    publishers?: string[];
    people?: string[];
    statuses?: string[];
    kinds?: string[];
    years?: string[];
    episodes?: string[];
};

export type AiRawResponse = {
    relevant: boolean;
    message?: string;
    blocks?: AiRawBlock[];
    filters?: AiRawFilters;
};

// Блок після резолву: текст, знайдена картка (з нашої БД), або згадана-але-відсутня сутність.
export type AiResolvedBlock =
    | {kind: "text"; text: string}
    | {kind: "card"; entityType: SearchEntityType; result: SearchResult}
    | {kind: "missing"; entityType: SearchEntityType; name: string};

// Атрибутний запит → посилання на відфільтрований каталог.
export type AiCatalogSummary = {
    mediaType: "anime" | "manga";
    url: string;
    summary: string;
    results: SearchResult[];
};

export type AiSearchResult = {
    relevant: boolean;
    // Вступний текст / стандартна відмова (off-topic) / повідомлення про помилку.
    message?: string;
    blocks: AiResolvedBlock[];
    catalog?: AiCatalogSummary;
    model?: string;
    cached?: boolean;
    // true — AI не дав придатної відповіді (збій провайдерів, конфігурації чи парсингу). Такі результати не кешуються.
    failed?: boolean;
};

export type AiHistoryItem = {
    id: number;
    query: string;
    resultCount: number | null;
    createdAt: string;
};

// Стан квоти AI-пошуку (used/max) для індикатора в UI.
export type AiRateStatus = {
    userDay: number;
    userDayMax: number;
    globalDay: number;
    globalDayMax: number;
};
