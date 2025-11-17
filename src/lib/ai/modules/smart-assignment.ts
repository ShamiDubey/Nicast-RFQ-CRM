import { callClaude } from "@/lib/ai/anthropic";
import { db } from "@/lib/db";
import { users, rfqs } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { eq, and, sql, inArray } from "drizzle-orm";

// ── Types ────────────────────────────────────────────────────────────────────

export interface SmartAssignmentInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly description?: string;
  readonly priority: string;
  readonly totalParts: number;
  readonly tags?: readonly string[];
  readonly clientId: string;
}

interface AssignmentCandidate {
  readonly userId: string;
  readonly userName: string;
  readonly email: string;
  readonly score: number;
  readonly reasoning: string;
}

interface AssignmentRecommendation {
  readonly recommendedUserId: string;
  readonly recommendedUserName: string;
  readonly candidates: readonly AssignmentCandidate[];
  readonly confidenceScore: number;
  readonly reasoning: string;
}

export interface SmartAssignmentResult {
  readonly recommendation: AssignmentRecommendation;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an intelligent RFQ assignment engine for Nicast, a precision casting and machining company.
Recommend the best team member to handle an RFQ based on:

1. Current workload (fewer active RFQs = more capacity)
2. Role suitability (marketing members handle initial review, engineers handle technical assessment)
3. Historical performance with similar RFQs

You will receive:
- RFQ details (subject, description, priority, parts count, tags)
- Available team members with their roles, departments, and current active RFQ counts

Respond ONLY with valid JSON:
{
  "recommendedUserId": "string - UUID of recommended user",
  "recommendedUserName": "string",
  "candidates": [
    {
      "userId": "string - UUID",
      "userName": "string",
      "email": "string",
      "score": "number 0-100",
      "reasoning": "string"
    }
  ],
  "confidenceScore": "number between 0 and 1",
  "reasoning": "string - overall reasoning for the recommendation"
}`;

// ── Assignment ───────────────────────────────────────────────────────────────

export async function recommendAssignment(
  input: SmartAssignmentInput,
  triggeredBy?: string
): Promise<SmartAssignmentResult> {
  const startMs = Date.now();

  // Fetch active users who can be assigned (marketing or engineering roles)
  const eligibleRoles = [
    "admin",
    "marketing_lead",
    "marketing_member",
    "qnpd_engineer",
  ] as const;

  const activeUsers = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      department: users.department,
    })
    .from(users)
    .where(
      and(
        eq(users.isActive, true),
        inArray(users.role, [...eligibleRoles])
      )
    );

  // Count active RFQs per user
  const activeRfqCounts = await db
    .select({
      assignedTo: rfqs.assignedTo,
      count: sql<number>`count(*)::int`,
    })
    .from(rfqs)
    .where(
      and(
        inArray(rfqs.status, [
          "email_received",
          "parsing",
          "pending_client_input",
          "marketing_review",
          "qnpd_quotation",
        ])
      )
    )
    .groupBy(rfqs.assignedTo);

  const workloadMap = new Map(
    activeRfqCounts
      .filter((row) => row.assignedTo !== null)
      .map((row) => [row.assignedTo!, row.count])
  );

  const teamSummary = activeUsers
    .map((u) => {
      const activeCount = workloadMap.get(u.id) ?? 0;
      return `- ${u.name} (${u.email}), Role: ${u.role}, Dept: ${u.department ?? "N/A"}, Active RFQs: ${activeCount}, ID: ${u.id}`;
    })
    .join("\n");

  const userMessage = [
    `RFQ Subject: ${input.subject}`,
    input.description ? `Description: ${input.description}` : null,
    `Priority: ${input.priority}`,
    `Total Parts: ${input.totalParts}`,
    input.tags && input.tags.length > 0
      ? `Tags: ${input.tags.join(", ")}`
      : null,
    "",
    "Available Team Members:",
    teamSummary,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 2048,
    temperature: 0.2,
  });

  const recommendation = JSON.parse(
    response.content
  ) as AssignmentRecommendation;

  const logEntry: AiLogEntry = {
    moduleName: "decision_recommender",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      priority: input.priority,
      totalParts: input.totalParts,
      candidateCount: activeUsers.length,
    },
    output: {
      recommendedUserId: recommendation.recommendedUserId,
      recommendedUserName: recommendation.recommendedUserName,
      candidateCount: recommendation.candidates.length,
    },
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(recommendation.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    recommendation,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
