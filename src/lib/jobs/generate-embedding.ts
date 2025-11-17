/**
 * Embedding generation job — runs inline or via dispatchAsync.
 * Replaces the BullMQ embedding worker.
 */

import { eq, and, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqEmbeddings } from "@/lib/db/schema";
import { generateEmbedding } from "@/lib/ai/openai";
import { createHash } from "crypto";
import { dispatchAsync, type EmbeddingJobData } from "@/lib/queue/dispatcher";
import { processNotificationJob } from "./send-notification";

const DUPLICATE_SIMILARITY_THRESHOLD = 0.92;
const MAX_SIMILAR_RESULTS = 5;

export async function processEmbeddingJob(
  data: EmbeddingJobData,
): Promise<void> {
  const { rfqId, contentType, content } = data;

  console.info(
    `[Embedding] Generating embedding for RFQ ${rfqId} (${contentType})`,
  );

  // Step 1: Content hash deduplication
  const contentHash = createHash("sha256")
    .update(content)
    .digest("hex");

  const existingEmbedding = await db
    .select({ id: rfqEmbeddings.id })
    .from(rfqEmbeddings)
    .where(
      and(
        eq(rfqEmbeddings.rfqId, rfqId),
        eq(rfqEmbeddings.contentHash, contentHash),
      ),
    )
    .limit(1);

  if (existingEmbedding.length > 0) {
    console.info(`[Embedding] Already exists for RFQ ${rfqId} — skipping`);
    return;
  }

  // Step 2: Generate embedding via OpenAI
  const embeddingResult = await generateEmbedding(content);

  // Step 3: Store in database
  await db.insert(rfqEmbeddings).values({
    rfqId,
    contentType,
    contentHash,
    contentPreview: content.slice(0, 500),
    embedding: [...embeddingResult.embedding],
    modelName: embeddingResult.model,
  });

  // Step 4: Run duplicate detection
  const duplicates = await findSimilarRFQs(rfqId, [...embeddingResult.embedding]);

  if (duplicates.length > 0) {
    const topMatch = duplicates[0];
    if (topMatch && topMatch.similarity >= DUPLICATE_SIMILARITY_THRESHOLD) {
      console.info(
        `[Embedding] Potential duplicate: RFQ ${rfqId} matches RFQ ${topMatch.rfqId} ` +
          `(${(topMatch.similarity * 100).toFixed(1)}%)`,
      );

      dispatchAsync("notify-duplicate", processNotificationJob, {
        type: "ai_flag" as const,
        rfqId,
        flagType: "duplicate",
        details: `Potential duplicate of RFQ ${topMatch.rfqId} (similarity: ${(topMatch.similarity * 100).toFixed(1)}%)`,
      });
    }
  }

  console.info(`[Embedding] Stored for RFQ ${rfqId}`);
}

// ── Similarity Search ────────────────────────────────────────────────────────

interface SimilarRFQ {
  readonly rfqId: string;
  readonly similarity: number;
  readonly contentPreview: string | null;
}

async function findSimilarRFQs(
  excludeRfqId: string,
  queryEmbedding: number[],
): Promise<readonly SimilarRFQ[]> {
  try {
    const vectorStr = `[${queryEmbedding.join(",")}]`;

    const results = await db.execute(sql`
      SELECT
        rfq_id,
        content_preview,
        1 - (embedding <=> ${vectorStr}::vector) AS similarity
      FROM rfq_embeddings
      WHERE rfq_id != ${excludeRfqId}
      ORDER BY embedding <=> ${vectorStr}::vector
      LIMIT ${MAX_SIMILAR_RESULTS}
    `);

    const rows = results.rows as Array<{
      rfq_id: string;
      content_preview: string | null;
      similarity: number;
    }>;

    return Object.freeze(
      rows.map((row) => ({
        rfqId: row.rfq_id,
        similarity: Number(row.similarity),
        contentPreview: row.content_preview,
      })),
    );
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(`[Embedding] Similarity search failed: ${errorMessage}`);
    return [];
  }
}
