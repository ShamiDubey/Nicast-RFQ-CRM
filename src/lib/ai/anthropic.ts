/**
 * AI call wrapper — routes to OpenAI GPT-4o directly.
 *
 * Previously used Anthropic Claude as primary with OpenAI fallback.
 * Now uses OpenAI directly since the Anthropic key is not active.
 * The interface stays the same so all AI modules work without changes.
 */

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ClaudeMessage {
  readonly role: "user" | "assistant";
  readonly content: string;
}

export interface ClaudeRequest {
  readonly systemPrompt: string;
  readonly messages: readonly ClaudeMessage[];
  readonly maxTokens?: number;
  readonly temperature?: number;
}

export interface ClaudeResponse {
  readonly content: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly stopReason: string | null;
}

// ── Main call function (routes to OpenAI GPT-4o) ────────────────────────────

export async function callClaude(
  request: ClaudeRequest,
): Promise<ClaudeResponse> {
  const { callGpt4o } = await import("@/lib/ai/openai");

  const result = await callGpt4o({
    systemPrompt: request.systemPrompt,
    messages: request.messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    maxTokens: request.maxTokens,
    temperature: request.temperature,
  });

  return {
    content: result.content,
    model: result.model,
    inputTokens: result.inputTokens,
    outputTokens: result.outputTokens,
    stopReason: result.stopReason,
  };
}
