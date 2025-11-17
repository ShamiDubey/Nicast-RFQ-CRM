import { callClaude } from "@/lib/ai/anthropic";
import { db } from "@/lib/db";
import { orders, rfqCosts, rfqs, rfqDecisions, aiModuleLogs } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { eq, and, sql, desc } from "drizzle-orm";

// ── Types ────────────────────────────────────────────────────────────────────

export interface FeedbackLoopInput {
  readonly rfqId: string;
  readonly orderId?: string;
}

interface CostAccuracyMetric {
  readonly category: string;
  readonly estimated: string;
  readonly actual: string;
  readonly deviationPercent: number;
}

interface FeedbackAnalysis {
  readonly overallAccuracy: number;
  readonly costAccuracy: readonly CostAccuracyMetric[];
  readonly profitMarginActual: string | null;
  readonly profitMarginEstimated: string | null;
  readonly clientSatisfaction: {
    readonly qualityRating: number | null;
    readonly deliveryRating: number | null;
    readonly feedback: string | null;
  };
  readonly aiDecisionAccuracy: {
    readonly totalDecisions: number;
    readonly agreedCount: number;
    readonly disagreedCount: number;
    readonly unknownCount: number;
  };
  readonly improvements: readonly string[];
  readonly confidenceScore: number;
}

export interface FeedbackLoopResult {
  readonly analysis: FeedbackAnalysis;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a feedback analysis engine for Nicast's AI-powered RFQ system.
Analyze the accuracy of AI predictions by comparing estimated vs actual outcomes.

Evaluate:
1. Cost estimation accuracy (estimated vs actual costs by category)
2. Profit margin accuracy
3. Client satisfaction (quality and delivery ratings)
4. AI decision recommendation accuracy (how often humans agreed with AI)
5. Areas for improvement

Respond ONLY with valid JSON:
{
  "overallAccuracy": "number between 0 and 1",
  "costAccuracy": [
    {
      "category": "string",
      "estimated": "string - numeric value",
      "actual": "string - numeric value",
      "deviationPercent": "number"
    }
  ],
  "profitMarginActual": "string | null",
  "profitMarginEstimated": "string | null",
  "clientSatisfaction": {
    "qualityRating": "number | null",
    "deliveryRating": "number | null",
    "feedback": "string | null"
  },
  "aiDecisionAccuracy": {
    "totalDecisions": "number",
    "agreedCount": "number",
    "disagreedCount": "number",
    "unknownCount": "number"
  },
  "improvements": ["string"],
  "confidenceScore": "number between 0 and 1"
}`;

// ── Feedback analyzer ────────────────────────────────────────────────────────

export async function analyzeFeedback(
  input: FeedbackLoopInput,
  triggeredBy?: string
): Promise<FeedbackLoopResult> {
  const startMs = Date.now();

  // Fetch the RFQ
  const [rfq] = await db
    .select({
      id: rfqs.id,
      rfqNumber: rfqs.rfqNumber,
      subject: rfqs.subject,
      status: rfqs.status,
      estimatedValue: rfqs.estimatedValue,
      finalQuotedValue: rfqs.finalQuotedValue,
    })
    .from(rfqs)
    .where(eq(rfqs.id, input.rfqId));

  if (!rfq) {
    throw new Error(`RFQ not found: ${input.rfqId}`);
  }

  // Fetch the latest AI-generated cost sheet
  const [costSheet] = await db
    .select({
      materialCost: rfqCosts.materialCost,
      machiningCost: rfqCosts.machiningCost,
      labourCost: rfqCosts.labourCost,
      overheadCost: rfqCosts.overheadCost,
      totalCost: rfqCosts.totalCost,
      marginPercent: rfqCosts.marginPercent,
      isAiGenerated: rfqCosts.isAiGenerated,
    })
    .from(rfqCosts)
    .where(
      and(eq(rfqCosts.rfqId, input.rfqId), eq(rfqCosts.isAiGenerated, true))
    )
    .orderBy(desc(rfqCosts.version))
    .limit(1);

  // Fetch the linked order (if any)
  const orderQuery = input.orderId
    ? eq(orders.id, input.orderId)
    : eq(orders.rfqId, input.rfqId);

  const [order] = await db
    .select({
      orderValue: orders.orderValue,
      actualMaterialCost: orders.actualMaterialCost,
      actualLabourCost: orders.actualLabourCost,
      actualTotalCost: orders.actualTotalCost,
      profitMargin: orders.profitMargin,
      qualityRating: orders.qualityRating,
      deliveryRating: orders.deliveryRating,
      clientFeedback: orders.clientFeedback,
    })
    .from(orders)
    .where(orderQuery)
    .limit(1);

  // Fetch AI decision accuracy for this RFQ
  const decisions = await db
    .select({
      agreedWithAi: rfqDecisions.agreedWithAi,
    })
    .from(rfqDecisions)
    .where(eq(rfqDecisions.rfqId, input.rfqId));

  const agreedCount = decisions.filter((d) => d.agreedWithAi === "yes").length;
  const disagreedCount = decisions.filter(
    (d) => d.agreedWithAi === "no"
  ).length;
  const unknownCount = decisions.filter(
    (d) => d.agreedWithAi !== "yes" && d.agreedWithAi !== "no"
  ).length;

  // Fetch AI module log stats for this RFQ
  const aiLogStats = await db
    .select({
      totalCalls: sql<number>`count(*)::int`,
      successCount: sql<number>`count(*) FILTER (WHERE ${aiModuleLogs.isSuccess} = true)::int`,
    })
    .from(aiModuleLogs)
    .where(eq(aiModuleLogs.rfqId, input.rfqId));

  const logStats = aiLogStats[0];

  const userMessage = [
    `RFQ: ${rfq.rfqNumber} - ${rfq.subject}`,
    `Status: ${rfq.status}`,
    `Estimated Value: ${rfq.estimatedValue ?? "N/A"}`,
    `Final Quoted Value: ${rfq.finalQuotedValue ?? "N/A"}`,
    "",
    "AI Cost Estimate:",
    costSheet
      ? [
          `  Material: ₹${costSheet.materialCost}`,
          `  Machining: ₹${costSheet.machiningCost}`,
          `  Labour: ₹${costSheet.labourCost}`,
          `  Overhead: ₹${costSheet.overheadCost}`,
          `  Total: ₹${costSheet.totalCost}`,
          `  Margin: ${costSheet.marginPercent}%`,
        ].join("\n")
      : "  No AI cost estimate available.",
    "",
    "Actual Order Data:",
    order
      ? [
          `  Order Value: ₹${order.orderValue}`,
          `  Actual Material Cost: ${order.actualMaterialCost ? `₹${order.actualMaterialCost}` : "N/A"}`,
          `  Actual Labour Cost: ${order.actualLabourCost ? `₹${order.actualLabourCost}` : "N/A"}`,
          `  Actual Total Cost: ${order.actualTotalCost ? `₹${order.actualTotalCost}` : "N/A"}`,
          `  Profit Margin: ${order.profitMargin ? `${order.profitMargin}%` : "N/A"}`,
          `  Quality Rating: ${order.qualityRating ?? "N/A"}/5`,
          `  Delivery Rating: ${order.deliveryRating ?? "N/A"}/5`,
          `  Client Feedback: ${order.clientFeedback ?? "N/A"}`,
        ].join("\n")
      : "  No order data available yet.",
    "",
    `AI Decision Stats: ${decisions.length} decisions, ${agreedCount} agreed, ${disagreedCount} disagreed, ${unknownCount} unknown`,
    `AI Module Calls: ${logStats?.totalCalls ?? 0} total, ${logStats?.successCount ?? 0} successful`,
  ].join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 4096,
    temperature: 0.2,
  });

  const analysis = JSON.parse(response.content) as FeedbackAnalysis;

  const logEntry: AiLogEntry = {
    moduleName: "document_analyzer",
    rfqId: input.rfqId,
    input: {
      rfqNumber: rfq.rfqNumber,
      hasOrder: !!order,
      hasCostSheet: !!costSheet,
      decisionCount: decisions.length,
    },
    output: {
      overallAccuracy: analysis.overallAccuracy,
      improvementCount: analysis.improvements.length,
      costCategoryCount: analysis.costAccuracy.length,
    },
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(analysis.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    analysis,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
