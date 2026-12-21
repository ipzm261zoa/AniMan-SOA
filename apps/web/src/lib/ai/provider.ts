export type LlmRole = "system" | "user" | "assistant";

export type LlmMessage = {
    role: LlmRole;
    content: string;
};

export type JsonSchema = Record<string, unknown>;

export type ResponseSchema = {
    name: string;
    schema: JsonSchema;
};

export type ChatOptions = {
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
    responseSchema?: ResponseSchema;
    signal?: AbortSignal;
};

export type LlmUsage = {
    promptTokens?: number;
    completionTokens?: number;
};

export type LlmResult = {
    text: string;
    model: string;
    finishReason?: string;
    usage?: LlmUsage;
};

export interface LlmProvider {
    chat(messages: LlmMessage[], opts?: ChatOptions): Promise<LlmResult>;
}
