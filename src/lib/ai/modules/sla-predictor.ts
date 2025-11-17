import { callClaude } from "@/lib/ai/anthropic";
import { db } from "@/lib/db";
import { rfqs, holidays } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { sql, and, eq, gte, lte } from "drizzle-orm";

// ── Types ────────────────────────────────────────────────────────────────────

export interface SlaPredictorInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly priority: string;
  readonly totalParts: number;
  readonly estimatedValue?: string;
  readonly clientTier?: string;
  readonly createdAt: string;
}

interface SlaPrediction {
  readonly estimatedDays: number;
  readonly slaDeadline: string;
  readonly confidenceScore: number;
  readonly breakdown: readonly {
    readonly stage: string;
    readonly estimatedDays: number;
    readonly reasoning: string;
  }[];
  readonly riskFactors: readonly string[];
  readonly reasoning: string;
}

export interface SlaPredictorResult {
  readonly prediction: SlaPrediction;
  readonly businessDaysUsed: number;
  readonly holidaysConsidered: number;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an SLA prediction engine for Nicast, a precision casting and machining company.
Predict the total turnaround time for an RFQ based on:

1. Priority level (critical = faster SLA)
2. Number of parts and complexity
3. Client tier (premium clients get priority)
4. Historical stage durations (provided)
5. Upcoming holidays (provided)

RFQ stages and typical durations:
- Email parsing: 0.5 days
- Marketing review: 1-3 days
- QNPD quotation: 2-5 days (varies with part count)
- Admin review: 1-2 days
- Client follow-up: 1-3 days

Respond ONLY with valid JSON:
{
  "estimatedDays": "number - total business days",
  "slaDeadline": "string - ISO date of deadline",
  "confidenceScore": "number between 0 and 1",
  "breakdown": [
    {
      "stage": "string - stage name",
      "estimatedDays": "number",
      "reasoning": "string"
    }
  ],
  "riskFactors": ["string"],
  "reasoning": "string"
}`;

// ── Predictor ────────────────────────────────────────────────────────────────

export async function predictSla(
  input: SlaPredictorInput,
  triggeredBy?: string
): Promise<SlaPredictorResult> {
  const startMs = Date.now();

  const createdDate = new Date(input.createdAt);
  const thirtyDaysLater = new Date(createdDate);
  thirtyDaysLater.setDate(thirtyDaysLater.getDate() + 30);

  // Fetch historical average completion times
  const historicalStats = await db
    .select({
      avgDays: sql<number>`
        COALESCE(
          AVG(EXTRACT(EPOCH FROM (${rfqs.completedAt} - ${rfqs.createdAt})) / 86400),
          7
        )::numeric(10,1)
      `,
      completedCount: sql<number>`count(*)::int`,
    })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.status, "completed"),
        sql`${rfqs.completedAt} IS NOT NULL`
      )
    );

  // Fetch upcoming holidays
  const upcomingHolidays = await db
    .select({
      name: holidays.name,
      date: holidays.date,
    })
    .from(holidays)
    .where(
      and(
        eq(holidays.isActive, true),
        gte(holidays.date, createdDate.toISOString().split("T")[0]!),
        lte(holidays.date, thirtyDaysLater.toISOString().split("T")[0]!)
      )
    );

  const stats = historicalStats[0];
  const avgDays = stats ? Number(stats.avgDays) : 7;
  const completedCount = stats ? stats.completedCount : 0;

  const holidayList =
    upcomingHolidays.length > 0
      ? upcomingHolidays.map((h) => `${h.date}: ${h.name}`).join("\n")
      : "No holidays in the next 30 days.";

  const userMessage = [
    `RFQ Subject: ${input.subject}`,
    `Priority: ${input.priority}`,
    `Total Parts: ${input.totalParts}`,
    input.estimatedValue ? `Estimated Value: ₹${input.estimatedValue}` : null,
    input.clientTier ? `Client Tier: ${input.clientTier}` : null,
    `Created At: ${input.createdAt}`,
    "",
    `Historical Average Completion: ${avgDays} days (based on ${completedCount} completed RFQs)`,
    "",
    "Upcoming Holidays:",
    holidayList,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 2048,
    temperature: 0.2,
  });

  const prediction = JSON.parse(response.content) as SlaPrediction;

  const logEntry: AiLogEntry = {
    moduleName: "decision_recommender",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      priority: input.priority,
      totalParts: input.totalParts,
      createdAt: input.createdAt,
    },
    output: {
      estimatedDays: prediction.estimatedDays,
      slaDeadline: prediction.slaDeadline,
      stageCount: prediction.breakdown.length,
      riskCount: prediction.riskFactors.length,
    },
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(prediction.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    prediction,
    businessDaysUsed: prediction.estimatedDays,
    holidaysConsidered: upcomingHolidays.length,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
