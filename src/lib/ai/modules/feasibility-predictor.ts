import { callClaude } from "@/lib/ai/anthropic";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";

// ── Types ────────────────────────────────────────────────────────────────────

export interface FeasibilityInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly description?: string;
  readonly parts: readonly {
    readonly partName: string;
    readonly material?: string;
    readonly materialGrade?: string;
    readonly quantity?: number;
    readonly processType?: string;
    readonly tolerance?: string;
    readonly heatTreatment?: string;
    readonly testingRequirements?: string;
  }[];
  readonly clientTier?: string;
  readonly totalParts: number;
}

interface FeasibilityAssessment {
  readonly overallFeasibility: "feasible" | "partially_feasible" | "not_feasible";
  readonly confidenceScore: number;
  readonly partAssessments: readonly {
    readonly partName: string;
    readonly feasible: boolean;
    readonly reason: string;
    readonly riskFactors: readonly string[];
  }[];
  readonly overallRisks: readonly string[];
  readonly recommendations: readonly string[];
  readonly estimatedComplexity: "low" | "medium" | "high" | "very_high";
}

export interface FeasibilityResult {
  readonly assessment: FeasibilityAssessment;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a manufacturing feasibility expert for Nicast, a precision casting and machining company in India.
Assess whether the requested parts can be manufactured given the company's capabilities:
- Investment casting (lost-wax process)
- CNC machining (3, 4, and 5 axis)
- Heat treatment (in-house furnaces)
- Surface treatments (plating, anodizing, painting)
- Material capabilities: ferrous and non-ferrous alloys, stainless steel, carbon steel, aluminium, copper alloys

Evaluate each part for:
1. Material availability and processability
2. Dimensional and tolerance feasibility
3. Process complexity
4. Testing and certification requirements

Respond ONLY with valid JSON:
{
  "overallFeasibility": "feasible | partially_feasible | not_feasible",
  "confidenceScore": "number between 0 and 1",
  "partAssessments": [
    {
      "partName": "string",
      "feasible": "boolean",
      "reason": "string",
      "riskFactors": ["string"]
    }
  ],
  "overallRisks": ["string"],
  "recommendations": ["string"],
  "estimatedComplexity": "low | medium | high | very_high"
}`;

// ── Predictor ────────────────────────────────────────────────────────────────

export async function predictFeasibility(
  input: FeasibilityInput,
  triggeredBy?: string
): Promise<FeasibilityResult> {
  const startMs = Date.now();

  const partsDetail = input.parts
    .map((p, i) => {
      const lines = [`Part ${i + 1}: ${p.partName}`];
      if (p.material) lines.push(`  Material: ${p.material}`);
      if (p.materialGrade) lines.push(`  Grade: ${p.materialGrade}`);
      if (p.quantity) lines.push(`  Quantity: ${p.quantity}`);
      if (p.processType) lines.push(`  Process: ${p.processType}`);
      if (p.tolerance) lines.push(`  Tolerance: ${p.tolerance}`);
      if (p.heatTreatment) lines.push(`  Heat Treatment: ${p.heatTreatment}`);
      if (p.testingRequirements) lines.push(`  Testing: ${p.testingRequirements}`);
      return lines.join("\n");
    })
    .join("\n\n");

  const userMessage = [
    `RFQ Subject: ${input.subject}`,
    input.description ? `Description: ${input.description}` : null,
    `Total Parts: ${input.totalParts}`,
    input.clientTier ? `Client Tier: ${input.clientTier}` : null,
    "",
    "Parts:",
    partsDetail,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 4096,
    temperature: 0.2,
  });

  const assessment = JSON.parse(response.content) as FeasibilityAssessment;

  const logEntry: AiLogEntry = {
    moduleName: "decision_recommender",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      totalParts: input.totalParts,
      partNames: input.parts.map((p) => p.partName),
    },
    output: {
      overallFeasibility: assessment.overallFeasibility,
      estimatedComplexity: assessment.estimatedComplexity,
      riskCount: assessment.overallRisks.length,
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
