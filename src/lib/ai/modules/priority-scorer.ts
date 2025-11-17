import { callClaude } from "@/lib/ai/anthropic";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import type { RfqPriority } from "@/lib/db/types";

// ── Types ────────────────────────────────────────────────────────────────────

export interface PriorityScorerInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly description?: string;
  readonly clientName: string;
  readonly clientTier?: string;
  readonly totalRfqs?: number;
  readonly convertedRfqs?: number;
  readonly conversionRate?: string;
  readonly totalOrderValue?: string;
  readonly totalParts: number;
  readonly estimatedValue?: string;
  readonly slaDeadline?: string;
  readonly sourceEmailDate?: string;
}

interface PriorityAssessment {
  readonly priority: RfqPriority;
  readonly score: number;
  readonly confidenceScore: number;
  readonly factors: readonly {
    readonly factor: string;
    readonly weight: number;
    readonly reasoning: string;
  }[];
  readonly reasoning: string;
}

export interface PriorityScorerResult {
  readonly assessment: PriorityAssessment;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an RFQ priority scoring engine for Nicast, a precision casting and machining company.
Score the priority of an incoming RFQ based on:

1. Client value: tier, conversion rate, total order value, RFQ history
2. Deal size: estimated value, number of parts
3. Urgency: SLA deadline proximity, email date
4. Strategic fit: material/process alignment with company capabilities

Priority levels: "low", "medium", "high", "critical"
Score: 0 to 100 (0 = lowest priority, 100 = highest)

Respond ONLY with valid JSON:
{
  "priority": "low | medium | high | critical",
  "score": "number 0-100",
  "confidenceScore": "number between 0 and 1",
  "factors": [
    {
      "factor": "string - factor name",
      "weight": "number 0-1 - how much this factor contributed",
      "reasoning": "string"
    }
  ],
  "reasoning": "string - overall reasoning"
}`;

// ── Scorer ───────────────────────────────────────────────────────────────────

export async function scorePriority(
  input: PriorityScorerInput,
  triggeredBy?: string
): Promise<PriorityScorerResult> {
  const startMs = Date.now();

  const userMessage = [
    `RFQ Subject: ${input.subject}`,
    input.description ? `Description: ${input.description}` : null,
    `Client: ${input.clientName}`,
    input.clientTier ? `Client Tier: ${input.clientTier}` : null,
    input.totalRfqs !== undefined ? `Client Total RFQs: ${input.totalRfqs}` : null,
    input.convertedRfqs !== undefined ? `Client Converted RFQs: ${input.convertedRfqs}` : null,
    input.conversionRate ? `Client Conversion Rate: ${input.conversionRate}%` : null,
    input.totalOrderValue ? `Client Total Order Value: ₹${input.totalOrderValue}` : null,
    `Total Parts: ${input.totalParts}`,
    input.estimatedValue ? `Estimated Value: ₹${input.estimatedValue}` : null,
    input.slaDeadline ? `SLA Deadline: ${input.slaDeadline}` : null,
    input.sourceEmailDate ? `Email Received: ${input.sourceEmailDate}` : null,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 2048,
    temperature: 0.15,
  });

  const assessment = JSON.parse(response.content) as PriorityAssessment;

  const logEntry: AiLogEntry = {
    moduleName: "client_classifier",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      clientName: input.clientName,
      clientTier: input.clientTier ?? null,
      totalParts: input.totalParts,
      estimatedValue: input.estimatedValue ?? null,
    },
    output: {
      priority: assessment.priority,
      score: assessment.score,
      factorCount: assessment.factors.length,
    },
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(assessment.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    assessment,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
