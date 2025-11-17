import { callClaude } from "@/lib/ai/anthropic";
import { db } from "@/lib/db";
import { materialRates, rfqCosts } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { eq, and, sql } from "drizzle-orm";

// ── Types ────────────────────────────────────────────────────────────────────

export interface CostEstimatorInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly parts: readonly {
    readonly partName: string;
    readonly material?: string;
    readonly materialGrade?: string;
    readonly quantity: number;
    readonly processType?: string;
    readonly heatTreatment?: string;
    readonly testingRequirements?: string;
    readonly dimensions?: {
      readonly length?: number;
      readonly width?: number;
      readonly height?: number;
      readonly weight?: number;
    };
  }[];
  readonly createdBy?: string;
}

interface CostBreakdown {
  readonly materialCost: string;
  readonly machiningCost: string;
  readonly labourCost: string;
  readonly overheadCost: string;
  readonly heatTreatmentCost: string;
  readonly surfaceTreatmentCost: string;
  readonly testingCost: string;
  readonly packagingCost: string;
  readonly transportCost: string;
  readonly subtotal: string;
  readonly marginPercent: string;
  readonly marginAmount: string;
  readonly totalCost: string;
  readonly confidenceScore: number;
  readonly lineItems: readonly {
    readonly partName: string;
    readonly quantity: number;
    readonly unitCost: string;
    readonly totalCost: string;
    readonly breakdown: Record<string, unknown>;
  }[];
  readonly assumptions: readonly string[];
}

export interface CostEstimatorResult {
  readonly estimate: CostBreakdown;
  readonly costSheetId: string;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are a cost estimation expert for Nicast, a precision casting and machining company in India.
Generate a detailed cost estimate for an RFQ based on the parts specifications and current material rates.

Cost categories:
1. Material cost (based on material type, grade, weight)
2. Machining cost (based on complexity, process type)
3. Labour cost (based on estimated hours)
4. Overhead cost (typically 15-25% of direct costs)
5. Heat treatment cost (if required)
6. Surface treatment cost (if required)
7. Testing/inspection cost (based on requirements)
8. Packaging cost
9. Transport cost

Apply a standard margin (15-25% depending on complexity and volume).
All values in INR.

You will also receive current material rates from the database. Use them for accurate material cost estimation.

Respond ONLY with valid JSON:
{
  "materialCost": "string - numeric value",
  "machiningCost": "string - numeric value",
  "labourCost": "string - numeric value",
  "overheadCost": "string - numeric value",
  "heatTreatmentCost": "string - numeric value",
  "surfaceTreatmentCost": "string - numeric value",
  "testingCost": "string - numeric value",
  "packagingCost": "string - numeric value",
  "transportCost": "string - numeric value",
  "subtotal": "string - numeric value",
  "marginPercent": "string - numeric value",
  "marginAmount": "string - numeric value",
  "totalCost": "string - numeric value",
  "confidenceScore": "number between 0 and 1",
  "lineItems": [
    {
      "partName": "string",
      "quantity": "number",
      "unitCost": "string - numeric value",
      "totalCost": "string - numeric value",
      "breakdown": {}
    }
  ],
  "assumptions": ["string"]
}`;

// ── Estimator ────────────────────────────────────────────────────────────────

export async function estimateCost(
  input: CostEstimatorInput,
  triggeredBy?: string
): Promise<CostEstimatorResult> {
  const startMs = Date.now();

  // Fetch relevant material rates
  const materials = input.parts
    .map((p) => p.material)
    .filter((m): m is string => m !== undefined && m !== null);

  const rates =
    materials.length > 0
      ? await db
          .select({
            materialName: materialRates.materialName,
            materialGrade: materialRates.materialGrade,
            ratePerUnit: materialRates.ratePerUnit,
            unit: materialRates.unit,
            currency: materialRates.currency,
          })
          .from(materialRates)
          .where(
            and(
              eq(materialRates.isActive, true),
              sql`${materialRates.materialName} ILIKE ANY(ARRAY[${sql.join(
                materials.map((m) => sql`${"%" + m + "%"}`),
                sql`, `
              )}])`
            )
          )
      : [];

  const ratesSummary =
    rates.length > 0
      ? rates
          .map(
            (r) =>
              `${r.materialName}${r.materialGrade ? ` (${r.materialGrade})` : ""}: ₹${r.ratePerUnit}/${r.unit}`
          )
          .join("\n")
      : "No specific rates found — use industry standard estimates.";

  const partsDetail = input.parts
    .map((p, i) => {
      const lines = [`Part ${i + 1}: ${p.partName}`];
      if (p.material) lines.push(`  Material: ${p.material}`);
      if (p.materialGrade) lines.push(`  Grade: ${p.materialGrade}`);
      lines.push(`  Quantity: ${p.quantity}`);
      if (p.processType) lines.push(`  Process: ${p.processType}`);
      if (p.heatTreatment) lines.push(`  Heat Treatment: ${p.heatTreatment}`);
      if (p.testingRequirements) lines.push(`  Testing: ${p.testingRequirements}`);
      if (p.dimensions) {
        const dims = p.dimensions;
        const dimParts: string[] = [];
        if (dims.length !== undefined) dimParts.push(`L:${dims.length}`);
        if (dims.width !== undefined) dimParts.push(`W:${dims.width}`);
        if (dims.height !== undefined) dimParts.push(`H:${dims.height}`);
        if (dims.weight !== undefined) dimParts.push(`Wt:${dims.weight}kg`);
        if (dimParts.length > 0) lines.push(`  Dimensions: ${dimParts.join(", ")}`);
      }
      return lines.join("\n");
    })
    .join("\n\n");

  const userMessage = [
    `RFQ Subject: ${input.subject}`,
    "",
    "Material Rates:",
    ratesSummary,
    "",
    "Parts:",
    partsDetail,
  ].join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 4096,
    temperature: 0.2,
  });

  const estimate = JSON.parse(response.content) as CostBreakdown;

  // Persist the AI-generated cost sheet
  const [costSheet] = await db
    .insert(rfqCosts)
    .values({
      rfqId: input.rfqId,
      version: 1,
      materialCost: estimate.materialCost,
      machiningCost: estimate.machiningCost,
      labourCost: estimate.labourCost,
      overheadCost: estimate.overheadCost,
      heatTreatmentCost: estimate.heatTreatmentCost,
      surfaceTreatmentCost: estimate.surfaceTreatmentCost,
      testingCost: estimate.testingCost,
      packagingCost: estimate.packagingCost,
      transportCost: estimate.transportCost,
      subtotal: estimate.subtotal,
      marginPercent: estimate.marginPercent,
      marginAmount: estimate.marginAmount,
      totalCost: estimate.totalCost,
      lineItems: estimate.lineItems as unknown as Record<string, unknown>[],
      isAiGenerated: true,
      aiModel: response.model,
      aiConfidence: String(estimate.confidenceScore),
      notes: `AI-generated estimate. Assumptions: ${estimate.assumptions.join("; ")}`,
      createdBy: input.createdBy ?? undefined,
    })
    .returning({ id: rfqCosts.id });

  const logEntry: AiLogEntry = {
    moduleName: "cost_estimator",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      partCount: input.parts.length,
      materialsQueried: materials,
      ratesFound: rates.length,
    },
    output: {
      totalCost: estimate.totalCost,
      marginPercent: estimate.marginPercent,
      lineItemCount: estimate.lineItems.length,
      costSheetId: costSheet!.id,
    },
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(estimate.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    estimate,
    costSheetId: costSheet!.id,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
