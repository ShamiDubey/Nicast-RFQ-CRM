import { callClaude } from "@/lib/ai/anthropic";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";

// ── Types ────────────────────────────────────────────────────────────────────

interface ParsedPart {
  readonly partName: string;
  readonly partNumber?: string;
  readonly material?: string;
  readonly materialGrade?: string;
  readonly quantity?: number;
  readonly finish?: string;
  readonly tolerance?: string;
  readonly processType?: string;
  readonly heatTreatment?: string;
  readonly testingRequirements?: string;
  readonly dimensions?: {
    readonly length?: number;
    readonly width?: number;
    readonly height?: number;
    readonly weight?: number;
    readonly dimensionUnit?: string;
    readonly weightUnit?: string;
  };
}

interface ParsedEmailData {
  readonly subject: string;
  readonly clientName: string;
  readonly contactName?: string;
  readonly contactEmail?: string;
  readonly contactPhone?: string;
  readonly parts: readonly ParsedPart[];
  readonly totalParts: number;
  readonly deliveryRequirements?: string;
  readonly specialInstructions?: string;
  readonly tags: readonly string[];
  readonly confidenceScore: number;
}

export interface EmailParserInput {
  readonly emailSubject: string;
  readonly emailBody: string;
  readonly fromAddress: string;
  readonly attachmentNames?: readonly string[];
}

export interface EmailParserResult {
  readonly parsed: ParsedEmailData;
  readonly rawResponse: string;
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
}

// ── System prompt ────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `You are an expert email parser for a precision casting and machining company (Nicast).
Your job is to extract structured RFQ (Request for Quotation) data from incoming emails.

Extract:
1. Client/company name and contact details
2. Parts with specifications: name, part number, material, grade, quantity, finish, tolerance, process type, heat treatment, testing requirements, dimensions
3. Delivery requirements and special instructions
4. Tags for categorization (e.g., "casting", "machining", "urgent", "repeat-order")

Respond ONLY with valid JSON matching this schema:
{
  "subject": "string - RFQ subject line",
  "clientName": "string - company name",
  "contactName": "string | null",
  "contactEmail": "string | null",
  "contactPhone": "string | null",
  "parts": [
    {
      "partName": "string",
      "partNumber": "string | null",
      "material": "string | null",
      "materialGrade": "string | null",
      "quantity": "number | null",
      "finish": "string | null",
      "tolerance": "string | null",
      "processType": "string | null",
      "heatTreatment": "string | null",
      "testingRequirements": "string | null",
      "dimensions": {
        "length": "number | null",
        "width": "number | null",
        "height": "number | null",
        "weight": "number | null",
        "dimensionUnit": "string (default mm)",
        "weightUnit": "string (default kg)"
      }
    }
  ],
  "totalParts": "number",
  "deliveryRequirements": "string | null",
  "specialInstructions": "string | null",
  "tags": ["string"],
  "confidenceScore": "number between 0 and 1"
}

If information is unclear or missing, set the field to null and lower the confidenceScore.
Do NOT invent data. Only extract what is explicitly stated or strongly implied.`;

// ── Parser ───────────────────────────────────────────────────────────────────

export async function parseEmail(
  input: EmailParserInput,
  triggeredBy?: string
): Promise<EmailParserResult> {
  const startMs = Date.now();

  const userMessage = [
    `From: ${input.fromAddress}`,
    `Subject: ${input.emailSubject}`,
    input.attachmentNames && input.attachmentNames.length > 0
      ? `Attachments: ${input.attachmentNames.join(", ")}`
      : null,
    "",
    input.emailBody,
  ]
    .filter((line): line is string => line !== null)
    .join("\n");

  const response = await callClaude({
    systemPrompt: SYSTEM_PROMPT,
    messages: [{ role: "user", content: userMessage }],
    maxTokens: 4096,
    temperature: 0.1,
  });

  // Strip markdown code fences if present (GPT-4o sometimes wraps JSON in ```json ... ```)
  let cleanContent = response.content.trim();
  if (cleanContent.startsWith("```")) {
    cleanContent = cleanContent.replace(/^```(?:json)?\s*\n?/, "").replace(/\n?```\s*$/, "");
  }
  const parsed = JSON.parse(cleanContent) as ParsedEmailData;

  const logEntry: AiLogEntry = {
    moduleName: "email_parser",
    rfqId: null,
    input: {
      emailSubject: input.emailSubject,
      fromAddress: input.fromAddress,
      attachmentNames: input.attachmentNames ?? [],
    },
    output: parsed as unknown as Record<string, unknown>,
    model: response.model,
    promptTokens: response.inputTokens,
    completionTokens: response.outputTokens,
    totalTokens: response.inputTokens + response.outputTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(parsed.confidenceScore),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    parsed,
    rawResponse: response.content,
    model: response.model,
    inputTokens: response.inputTokens,
    outputTokens: response.outputTokens,
  };
}
