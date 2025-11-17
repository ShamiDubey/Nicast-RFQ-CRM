import { callClaude } from "@/lib/ai/anthropic";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";

// ── Types ────────────────────────────────────────────────────────────────────

export interface AutoReplyInput {
  readonly rfqId: string;
  readonly clientName: string;
  readonly contactName?: string;
  readonly rfqSubject: string;
  readonly rfqDescription?: string;
  readonly totalParts: number;
  readonly estimatedValue?: string;
  readonly priority: string;
  readonly slaDeadline?: string;
}

interface DraftedReply {
  readonly subject: string;
  readonly body: string;
  readonly tone: "formal" | "friendly" | "urgent";
  readonly suggestedFollowUpDays: number;
  readonly confidenceScore: number;
}

export interface AutoReplyResult {
  readonly draft: DraftedReply;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a professional email drafter for Nicast, a precision casting and machining company.
Draft an acknowledgment/auto-reply email for a received RFQ (Request for Quotation).

The reply should:
1. Acknowledge receipt of the RFQ
2. Mention key details (number of parts, subject)
3. Set expectations for next steps and timeline
4. Be professional and courteous
5. Adjust tone based on priority (urgent = more formal and time-sensitive)

Respond ONLY with valid JSON:
{
  "subject": "string - reply email subject",
  "body": "string - full email body with line breaks",
  "tone": "formal | friendly | urgent",
  "suggestedFollowUpDays": "number - days before follow-up",
  "confidenceScore": "number between 0 and 1"
}`;

// ── Drafter ──────────────────────────────────────────────────────────────────

export async function draftAutoReply(
  input: AutoReplyInput,
  triggeredBy?: string
): Promise<AutoReplyResult> {
  const startMs = Date.now();

  const userMessage = [
    `Client: ${input.clientName}`,
    input.contactName ? `Contact: ${input.contactName}` : null,
    `RFQ Subject: ${input.rfqSubject}`,
    input.rfqDescription ? `Description: ${input.rfqDescription}` : null,
    `Total Parts: ${input.totalParts}`,
    input.estimatedValue ? `Estimated Value: ${input.estimatedValue}` : null,
    `Priority: ${input.priority}`,
    input.slaDeadline ? `SLA Deadline: ${input.slaDeadline}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 2048,
    temperature: 0.4,
  });

  const draft = JSON.parse(response.content) as DraftedReply;

  const logEntry: AiLogEntry = {
    moduleName: "email_parser",
    rfqId: input.rfqId,
    input: {
      clientName: input.clientName,
      rfqSubject: input.rfqSubject,
      totalParts: input.totalParts,
      priority: input.priority,
    },
    output: draft as unknown as Record<string, unknown>,
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(draft.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    draft,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
