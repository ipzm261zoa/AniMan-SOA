import { getAiConfig } from "@/lib/ai/config";
import type { ChatOptions, LlmMessage, LlmProvider, LlmResult } from "@/lib/ai/provider";

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 15000;
const MAX_ERROR_BODY = 600;

type OpenRouterChoice = {
    message?: { content?: string | null };
    finish_reason?: string | null;
};

type OpenRouterResponse = {
    choices?: OpenRouterChoice[];
    usage?: {
        prompt_tokens?: number;
        completion_tokens?: number;
    };
};

function buildBody(model: string, messages: LlmMessage[], opts: ChatOptions | undefined) {
    const body: Record<string, unknown> = {
        model,
        messages,
    };

    if (typeof opts?.temperature === "number") {
        body.temperature = opts.temperature;
    }

    if (typeof opts?.maxTokens === "number") {
        body.max_tokens = opts.maxTokens;
    }

    if (opts?.responseSchema) {
        // strict:false — наша схема має опційні поля (text/card блоки), а strict-режим вимагає,
        // щоб усі поля були required. Тип json_schema усе одно орієнтує модель на валідний JSON,
        // а значення ми захищено парсимо й валідуємо на своєму боці.
        body.response_format = {
            type: "json_schema",
            json_schema: {
                name: opts.responseSchema.name,
                strict: false,
                schema: opts.responseSchema.schema,
            },
        };
    }

    return body;
}

function linkSignals(timeoutMs: number, external: AbortSignal | undefined) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    const onExternalAbort = () => controller.abort();

    if (external) {
        if (external.aborted) {
            controller.abort();
        } else {
            external.addEventListener("abort", onExternalAbort, { once: true });
        }
    }

    const cleanup = () => {
        clearTimeout(timeout);
        if (external) {
            external.removeEventListener("abort", onExternalAbort);
        }
    };

    return { signal: controller.signal, cleanup };
}

async function readErrorBody(response: Response): Promise<string> {
    try {
        const text = await response.text();
        return text.length > MAX_ERROR_BODY ? `${text.slice(0, MAX_ERROR_BODY)}…` : text;
    } catch {
        return "";
    }
}

export function createOpenRouterProvider(model: string): LlmProvider {
    return {
        async chat(messages: LlmMessage[], opts?: ChatOptions): Promise<LlmResult> {
            const config = getAiConfig();
            const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
            const { signal, cleanup } = linkSignals(timeoutMs, opts?.signal);

            const headers: Record<string, string> = {
                Authorization: `Bearer ${config.apiKey}`,
                "Content-Type": "application/json",
                "X-Title": config.title,
            };

            if (config.referer) {
                headers["HTTP-Referer"] = config.referer;
            }

            let response: Response;

            try {
                response = await fetch(ENDPOINT, {
                    method: "POST",
                    headers,
                    body: JSON.stringify(buildBody(model, messages, opts)),
                    signal,
                });
            } finally {
                cleanup();
            }

            if (!response.ok) {
                const body = await readErrorBody(response);
                throw new Error(`OpenRouter request failed (${response.status} ${response.statusText}): ${body}`);
            }

            const data = (await response.json()) as OpenRouterResponse;
            const choice = data.choices?.[0];

            return {
                text: choice?.message?.content ?? "",
                model,
                finishReason: choice?.finish_reason ?? undefined,
                usage: data.usage
                    ? {
                          promptTokens: data.usage.prompt_tokens,
                          completionTokens: data.usage.completion_tokens,
                      }
                    : undefined,
            };
        },
    };
}
