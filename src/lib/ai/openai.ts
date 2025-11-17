import OpenAI from "openai";

// ── Constants ─────────────────────────────────────────────────────────────────
const EMBEDDING_MODEL = "text-embedding-3-large" as const;
const EMBEDDING_DIMENSIONS = 1536 as const;
const GPT4O_MODEL = "gpt-4o" as const;

// ── Singleton ─────────────────────────────────────────────────────────────────
let clientInstance: OpenAI | null = null;

function getOpenAIClient(): OpenAI {
  if (clientInstance !== null) {
    return clientInstance;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY environment variable is not set. " +
        "Please add it to your .env.local file."
    );
  }

  clientInstance = new OpenAI({ apiKey });
  return clientInstance;
}

// ── Types ─────────────────────────────────────────────────────────────────────
export interface EmbeddingResult {
  readonly embedding: readonly number[];
  readonly model: string;
  readonly totalTokens: number;
}

export interface Gpt4oMessage {
  readonly role: "user" | "assistant" | "system";
  readonly content: string;
}

export interface Gpt4oRequest {
  readonly systemPrompt: string;
  readonly messages: readonly {
    readonly role: "user" | "assistant";
    readonly content: string;
  }[];
  readonly maxTokens?: number;
  readonly temperature?: number;
}

export interface Gpt4oResponse {
  readonly content: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly stopReason: string | null;
}

// ── Embedding generation ──────────────────────────────────────────────────────
export async function generateEmbedding(
  text: string
): Promise<EmbeddingResult> {
  if (!text || text.trim().length === 0) {
    throw new Error("Cannot generate embedding for empty text.");
  }

  const client = getOpenAIClient();

  const response = await client.embeddings.create({
    model: EMBEDDING_MODEL,
    input: text.trim(),
    dimensions: EMBEDDING_DIMENSIONS,
  });

  const data = response.data[0];
  if (!data) {
    throw new Error("OpenAI returned empty embedding response.");
  }

  return {
    embedding: Object.freeze([...data.embedding]),
    model: response.model,
    totalTokens: response.usage.total_tokens,
  };
}

// ── GPT-4o chat completion (used as Claude fallback) ──────────────────────────
export async function callGpt4o(
  request: Gpt4oRequest
): Promise<Gpt4oResponse> {
  const client = getOpenAIClient();
  const maxTokens = request.maxTokens ?? 4096;
  const temperature = request.temperature ?? 0.3;

  const messages: Gpt4oMessage[] = [
    { role: "system", content: request.systemPrompt },
    ...request.messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  const response = await client.chat.completions.create({
    model: GPT4O_MODEL,
    max_tokens: maxTokens,
    temperature,
    messages,
  });

  const choice = response.choices[0];
  if (!choice) {
    throw new Error("OpenAI returned empty completion response.");
  }

  return {
    content: choice.message.content ?? "",
    model: response.model,
    inputTokens: response.usage?.prompt_tokens ?? 0,
    outputTokens: response.usage?.completion_tokens ?? 0,
    stopReason: choice.finish_reason,
  };
}

// ── Exports ───────────────────────────────────────────────────────────────────
export {
  EMBEDDING_MODEL,
  EMBEDDING_DIMENSIONS,
  GPT4O_MODEL,
  getOpenAIClient,
};
