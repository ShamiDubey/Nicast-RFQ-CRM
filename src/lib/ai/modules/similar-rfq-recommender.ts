import { generateEmbedding } from "@/lib/ai/openai";
import { db } from "@/lib/db";
import { rfqEmbeddings, rfqs, clients, rfqCosts } from "@/lib/db/schema";
import { logAICall, elapsed } from "@/lib/ai/logger";
import type { AiLogEntry } from "@/lib/ai/logger";
import { eq, sql, ne, and } from "drizzle-orm";

// ── Types ────────────────────────────────────────────────────────────────────

export interface SimilarRfqInput {
  readonly rfqId: string;
  readonly subject: string;
  readonly description?: string;
  readonly parts?: readonly string[];
  readonly material?: string;
}

interface SimilarRfqMatch {
  readonly rfqId: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly status: string;
  readonly clientName: string;
  readonly similarityScore: number;
  readonly totalCost?: string | null;
  readonly estimatedValue?: string | null;
}

export interface SimilarRfqResult {
  readonly matches: readonly SimilarRfqMatch[];
  readonly totalFound: number;
  readonly embeddingModel: string;
  readonly embeddingTokens: number;
}

// ── Constants ────────────────────────────────────────────────────────────────

const SIMILARITY_THRESHOLD = 0.70;
const MAX_RESULTS = 10;

// ── Recommender ──────────────────────────────────────────────────────────────

export async function findSimilarRfqs(
  input: SimilarRfqInput,
  triggeredBy?: string
): Promise<SimilarRfqResult> {
  const startMs = Date.now();

  // Build content string for embedding
  const contentParts = [
    input.subject,
    input.description ?? "",
    input.material ?? "",
    ...(input.parts ?? []),
  ];
  const content = contentParts.filter(Boolean).join(" | ");

  const embeddingResult = await generateEmbedding(content);
  const vectorStr = `[${embeddingResult.embedding.join(",")}]`;

  // Query similar RFQs using pgvector cosine similarity
  const similarRows = await db
    .select({
      embeddingRfqId: rfqEmbeddings.rfqId,
      rfqNumber: rfqs.rfqNumber,
      rfqSubject: rfqs.subject,
      rfqStatus: rfqs.status,
      rfqEstimatedValue: rfqs.estimatedValue,
      clientName: clients.companyName,
      similarity: sql<number>`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector)`,
    })
    .from(rfqEmbeddings)
    .innerJoin(rfqs, eq(rfqEmbeddings.rfqId, rfqs.id))
    .innerJoin(clients, eq(rfqs.clientId, clients.id))
    .where(
      and(
        ne(rfqEmbeddings.rfqId, input.rfqId),
        eq(rfqEmbeddings.contentType, "rfq_full"),
        sql`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector) > ${SIMILARITY_THRESHOLD}`
      )
    )
    .orderBy(sql`1 - (${rfqEmbeddings.embedding} <=> ${vectorStr}::vector) DESC`)
    .limit(MAX_RESULTS);

  // Fetch latest cost sheet for each similar RFQ
  const matchRfqIds = similarRows.map((r) => r.embeddingRfqId);
  const costSheets =
    matchRfqIds.length > 0
      ? await db
          .select({
            rfqId: rfqCosts.rfqId,
            totalCost: rfqCosts.totalCost,
          })
          .from(rfqCosts)
          .where(sql`${rfqCosts.rfqId} = ANY(${matchRfqIds})`)
          .orderBy(rfqCosts.version)
      : [];

  const costMap = new Map(
    costSheets.map((cs) => [cs.rfqId, cs.totalCost])
  );

  const matches: SimilarRfqMatch[] = similarRows.map((row) => ({
    rfqId: row.embeddingRfqId,
    rfqNumber: row.rfqNumber,
    subject: row.rfqSubject,
    status: row.rfqStatus,
    clientName: row.clientName,
    similarityScore: Number(row.similarity),
    totalCost: costMap.get(row.embeddingRfqId) ?? null,
    estimatedValue: row.rfqEstimatedValue,
  }));

  const logEntry: AiLogEntry = {
    moduleName: "similar_rfq_finder",
    rfqId: input.rfqId,
    input: {
      subject: input.subject,
      material: input.material ?? null,
      partCount: input.parts?.length ?? 0,
    },
    output: {
      totalFound: matches.length,
      topSimilarity: matches.length > 0 ? matches[0]!.similarityScore : 0,
    },
    model: embeddingResult.model,
    totalTokens: embeddingResult.totalTokens,
    latencyMs: elapsed(startMs),
    isSuccess: true,
    confidenceScore:
      matches.length > 0 ? String(matches[0]!.similarityScore) : "0",
    triggeredBy,
  };

  await logAICall(logEntry);

  return {
    matches,
    totalFound: matches.length,
    embeddingModel: embeddingResult.model,
    embeddingTokens: embeddingResult.totalTokens,
  };
}
