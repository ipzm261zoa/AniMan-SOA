// Безкоштовні моделі OpenRouter періодично вимикають — перевіряйте, що в моделі є живі провайдери
// з підтримкою response_format: https://openrouter.ai/api/v1/models/<id>/endpoints
const DEFAULT_CHAT_MODELS = [
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3.5-super-vl:free",
    "google/gemma-4-26b-a4b-it:free",
];

const DEFAULT_TITLE = "AniMan";

export type AiConfig = {
    apiKey: string;
    chatModels: string[];
    referer?: string;
    title: string;
};

const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";

export type OpenAiConfig = {
    apiKey: string;
    model: string;
    baseUrl: string;
};

// Платний ChatGPT (нативний OpenAI). Повертає null, якщо OPENAI_API_KEY не заданий —
// тоді чат працює лише на безкоштовних моделях OpenRouter.
export function getOpenAiConfig(): OpenAiConfig | null {
    const apiKey = process.env.OPENAI_API_KEY?.trim();

    if (!apiKey) {
        return null;
    }

    return {
        apiKey,
        model: process.env.OPENAI_CHAT_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
        baseUrl: (process.env.OPENAI_BASE_URL?.trim() || DEFAULT_OPENAI_BASE_URL).replace(/\/+$/, ""),
    };
}

export class AiConfigError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AiConfigError";
    }
}

function parseChatModels(raw: string | undefined): string[] {
    if (!raw) {
        return [...DEFAULT_CHAT_MODELS];
    }

    const models = raw
        .split(",")
        .map((slug) => slug.trim())
        .filter((slug) => slug.length > 0);

    return models.length > 0 ? models : [...DEFAULT_CHAT_MODELS];
}

export function getAiConfig(): AiConfig {
    const apiKey = process.env.OPENROUTER_API_KEY;

    if (!apiKey) {
        throw new AiConfigError("OPENROUTER_API_KEY is not set; AI features are disabled.");
    }

    const referer = process.env.AI_HTTP_REFERER?.trim();

    return {
        apiKey,
        chatModels: parseChatModels(process.env.AI_CHAT_MODELS),
        referer: referer ? referer : undefined,
        title: process.env.AI_APP_TITLE?.trim() || DEFAULT_TITLE,
    };
}
