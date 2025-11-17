import { generateEmbedding } from "@/lib/ai/openai";
import { db } from "@/lib/db";
import { rfqEmbeddings, rfqs } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { eq, sql, and, ne } from "drizzle-orm";
import { createHash } from "crypto";

// ── Types ────────────────────────────────────────────────────────────────────

export interface DuplicateDetectorInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly description?: string;
  readonly clientId: string;
  readonly parts?: readonly string[];
}

interface DuplicateMatch {
  readonly rfqId: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly similarityScore: number;
  readonly clientId: string;
}

export interface DuplicateDetectorResult {
  readonly isDuplicate: boolean;
  readonly matches: readonly DuplicateMatch[];
  readonly highestSimilarity: number;
  readonly embeddingModel: string;
  readonly embeddingTokens: number;
}

// ── Constants ────────────────────────────────────────────────────────────────

const DUPLICATE_THRESHOLD = 0.92;
const SIMILAR_THRESHOLD = 0.80;
const MAX_RESULTS = 5;

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildContentString(input: DuplicateDetectorInput): string {
  const parts = [
    input.subject,
    input.description ?? "",
    ...(input.parts ?? []),
  ];
  return parts.filter(Boolean).join(" | ");
}

function computeContentHash(content: string): string {
  return createHash("sha256").update(content.trim().toLowerCase()).digest("hex");
}

// ── Detector ─────────────────────────────────────────────────────────────────

export async function detectDuplicates(
  input: DuplicateDetectorInput,
  triggeredBy?: string
): Promise<DuplicateDetectorResult> {
  const startMs = Date.now();

  const content = buildContentString(input);
  const contentHash = computeContentHash(content);

  // Generate embedding for the new RFQ content
  const embeddingResult = await generateEmbedding(content);
  const vectorStr = `[${embeddingResult.embedding.join(",")}]`;

  // Store embedding for future comparisons
  await db.insert(rfqEmbeddings).values({
    rfqId: input.rfqId,
    contentType: "rfq_full",
    contentHash,
    contentPreview: content.slice(0, 500),
    embedding: [...embeddingResult.embedding],
    modelName: embeddingResult.model,
  });

  // Find similar RFQs using cosine similarity via pgvector
  const similarRows = await db
    .select({
      embeddingRfqId: rfqEmbeddings.rfqId,
      rfqNumber: rfqs.rfqNumber,
      rfqSubject: rfqs.subject,
      rfqClientId: rfqs.clientId,
      similarity: sql<number>`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector)`,
    })
    .from(rfqEmbeddings)
    .innerJoin(rfqs, eq(rfqEmbeddings.rfqId, rfqs.id))
    .where(
      and(
        ne(rfqEmbeddings.rfqId, input.rfqId),
        eq(rfqEmbeddings.contentType, "rfq_full"),
        sql`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector) > ${SIMILAR_THRESHOLD}`
      )
    )
    .orderBy(sql`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector) DESC`)
    .limit(MAX_RESULTS);

  const matches: DuplicateMatch[] = similarRows.map((row) => ({
    rfqId: row.embeddingRfqId,
    rfqNumber: row.rfqNumber,
    subject: row.rfqSubject,
    similarityScore: Number(row.similarity),
    clientId: row.rfqClientId,
  }));

  const highestSimilarity =
    matches.length > 0 ? matches[0]!.similarityScore : 0;
  const isDuplicate = highestSimilarity >= DUPLICATE_THRESHOLD;

  const logEntry: AiLogEntry = {
    moduleName: "similar_rfq_finder",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      clientId: input.clientId,
      contentHash,
    },
    output: {
      isDuplicate,
      matchCount: matches.length,
      highestSimilarity,
    },
    model: embeddingResult.model,
    totalTokens: embeddingResult.totalTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore: String(highestSimilarity),
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    isDuplicate,
    matches,
    highestSimilarity,
    embeddingModel: embeddingResult.model,
    embeddingTokens: embeddingResult.totalTokens,
  };
}
