import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqEmbeddings } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { withRateLimit } from "@/lib/api/middleware";

/**
 * GET /api/rfqs/[id]/similar — Find similar past RFQs using pgvector.
 */
export const GET = withRateLimit(
  withAuth(
    async (
      _request,
      { params },
    ) => {
      const id = params["id"]!;

      try {
        // Get the embedding for this RFQ
        const embeddingRows = await db
          .select({ embedding: rfqEmbeddings.embedding })
          .from(rfqEmbeddings)
          .where(eq(rfqEmbeddings.rfqId, id))
          .limit(1);

        if (embeddingRows.length === 0) {
          return NextResponse.json({
            success: true,
            data: {
              similar: [],
              message: "No embedding found for this RFQ. Similar search unavailable.",
            },
          });
        }

        const embedding = embeddingRows[0]!.embedding;
        const vectorStr = `[${(embedding as number[]).join(",")}]`;

        // Find similar RFQs
        const results = await db.execute(sql`
          SELECT
            r.id,
            r.rfq_number,
            r.subject,
            r.status,
            r.estimated_value,
            r.final_quoted_value,
            c.company_name as client_name,
            1 - (e.embedding <=> ${vectorStr}::vector) AS similarity
          FROM rfq_embeddings e
          JOIN rfqs r ON r.id = e.rfq_id
          LEFT JOIN clients c ON c.id = r.client_id
          WHERE e.rfq_id != ${id}
          ORDER BY e.embedding <=> ${vectorStr}::vector
          LIMIT 3
        `);

        const similar = (results.rows as Array<Record<string, unknown>>).map((row) => ({
          id: row.id,
          rfqNumber: row.rfq_number,
          subject: row.subject,
          status: row.status,
          estimatedValue: row.estimated_value,
          finalQuotedValue: row.final_quoted_value,
          clientName: row.client_name,
          similarity: Number(row.similarity),
        }));

        return NextResponse.json({ success: true, data: { similar } });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[API:Similar] Failed for RFQ ${id}: ${message}`);
        return NextResponse.json(
          { success: false, error: "Similarity search failed" },
          { status: 500 },
        );
      }
    },
  ),
);
