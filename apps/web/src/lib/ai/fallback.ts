import {AiConfigError, getAiConfig, getOpenAiConfig} from "@/lib/ai/config";
import {createOpenRouterProvider} from "@/lib/ai/openrouter";
import {createOpenAiProvider} from "@/lib/ai/openai";
import type {ChatOptions, LlmMessage, LlmProvider, LlmResult} from "@/lib/ai/provider";

const RETRY_BACKOFF_MS = 400;
const COOLDOWN_MS = 30000;

const cooldowns = new Map<string, number>();

type ChainEntry = {
    label: string;
    provider: LlmProvider;
};

type Classification = {
    transient: boolean;
    status?: number;
};

function statusFromError(error: unknown): number | undefined {
    if (!(error instanceof Error)) {
        return undefined;
    }

    const match = error.message.match(/failed \((\d{3})\b/);
    return match ? Number(match[1]) : undefined;
}

function isAbortLike(error: unknown): boolean {
    if (!(error instanceof Error)) {
        return false;
    }

    return error.name === "AbortError" || error.name === "TimeoutError" || /timed? ?out/i.test(error.message);
}

function classify(error: unknown): Classification {
    const status = statusFromError(error);

    if (status !== undefined) {
        const transient = status === 429 || status >= 500;
        return {transient, status};
    }

    return {transient: isAbortLike(error)};
}

function delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCoolingDown(label: string): boolean {
    const until = cooldowns.get(label);

    if (until === undefined) {
        return false;
    }

    if (until <= Date.now()) {
        cooldowns.delete(label);
        return false;
    }

    return true;
}

function describe(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}

// Будує впорядкований ланцюг провайдерів: спершу платний ChatGPT (якщо заданий OPENAI_API_KEY),
// далі безкоштовні моделі OpenRouter як резерв. Якщо передано явний список моделей — лише OpenRouter.
function buildChain(models?: string[]): ChainEntry[] {
    const chain: ChainEntry[] = [];

    if (!models) {
        const openai = getOpenAiConfig();
        if (openai) {
            chain.push({label: openai.model, provider: createOpenAiProvider(openai.model, openai)});
        }
    }

    try {
        const slugs = models ?? getAiConfig().chatModels;
        for (const slug of slugs) {
            chain.push({label: slug, provider: createOpenRouterProvider(slug)});
        }
    } catch (error) {
        if (!(error instanceof AiConfigError)) {
            throw error;
        }
        // OpenRouter не налаштований — покладаємось на те, що вже є в ланцюгу (напр. OpenAI).
    }

    return chain;
}

export async function chatWithFallback(
    messages: LlmMessage[],
    opts?: ChatOptions,
    models?: string[],
): Promise<LlmResult> {
    const chain = buildChain(models);

    if (chain.length === 0) {
        throw new AiConfigError("No chat providers configured; set OPENAI_API_KEY or OPENROUTER_API_KEY.");
    }

    const attempts: string[] = [];
    let skippedAll = true;

    for (const entry of chain) {
        if (isCoolingDown(entry.label)) {
            attempts.push(`${entry.label}: skipped (cooldown)`);
            continue;
        }

        skippedAll = false;

        try {
            return await entry.provider.chat(messages, opts);
        } catch (firstError) {
            const first = classify(firstError);

            if (first.status === 429) {
                cooldowns.set(entry.label, Date.now() + COOLDOWN_MS);
            }

            if (!first.transient) {
                attempts.push(`${entry.label}: ${describe(firstError)}`);
                continue;
            }

            await delay(RETRY_BACKOFF_MS);

            try {
                return await entry.provider.chat(messages, opts);
            } catch (retryError) {
                const retry = classify(retryError);

                if (retry.status === 429) {
                    cooldowns.set(entry.label, Date.now() + COOLDOWN_MS);
                }

                attempts.push(`${entry.label}: ${describe(retryError)}`);
            }
        }
    }

    const reason = skippedAll
        ? "all providers are cooling down"
        : attempts.join("; ") || "no chat providers available";

    throw new Error(`chatWithFallback exhausted all providers: ${reason}`);
}
