import type {OpenAiConfig} from "@/lib/ai/config";
import type {ChatOptions, LlmMessage, LlmProvider, LlmResult} from "@/lib/ai/provider";

const DEFAULT_TIMEOUT_MS = 30000;
const MAX_ERROR_BODY = 600;

type OpenAiChoice = {
    message?: {content?: string | null};
    finish_reason?: string | null;
};

type OpenAiResponse = {
    choices?: OpenAiChoice[];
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
        // strict:false — наші схеми не позначають усі поля як required (чого вимагає strict-режим);
        // тип json_schema все одно гарантує валідний JSON, а значення валідуються на нашому боці.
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
            external.addEventListener("abort", onExternalAbort, {once: true});
        }
    }

    const cleanup = () => {
        clearTimeout(timeout);
        if (external) {
            external.removeEventListener("abort", onExternalAbort);
        }
    };

    return {signal: controller.signal, cleanup};
}

async function readErrorBody(response: Response): Promise<string> {
    try {
        const text = await response.text();
        return text.length > MAX_ERROR_BODY ? `${text.slice(0, MAX_ERROR_BODY)}…` : text;
    } catch {
        return "";
    }
}

export function createOpenAiProvider(model: string, config: OpenAiConfig): LlmProvider {
    const endpoint = `${config.baseUrl}/chat/completions`;

    return {
        async chat(messages: LlmMessage[], opts?: ChatOptions): Promise<LlmResult> {
            const timeoutMs = opts?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
            const {signal, cleanup} = linkSignals(timeoutMs, opts?.signal);

            const headers: Record<string, string> = {
                Authorization: `Bearer ${config.apiKey}`,
                "Content-Type": "application/json",
            };

            let response: Response;

            try {
                response = await fetch(endpoint, {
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
                throw new Error(`OpenAI request failed (${response.status} ${response.statusText}): ${body}`);
            }

            const data = (await response.json()) as OpenAiResponse;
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
