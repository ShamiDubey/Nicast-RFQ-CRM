import { db } from "@/lib/db";
import { rfqs, rfqTimeline } from "@/lib/db/schema";
import { eq, desc, asc, count } from "drizzle-orm";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import {
  apiError,
  apiPaginated,
  buildPaginationMeta,
} from "@/lib/api/response";

// ── GET /api/rfqs/[id]/timeline — Chronological event log ───────────────────

export const GET = withRateLimit(
  withAuth(async (req, { params }) => {
    const id = params.id as string;

    // Verify RFQ exists
    const [rfq] = await db
      .select({ id: rfqs.id })
      .from(rfqs)
      .where(eq(rfqs.id, id))
      .limit(1);

    if (!rfq) {
      return apiError("RFQ not found", 404);
    }

    // Parse pagination from query
    const url = new URL(req.url);
    const page = Math.max(1, parseInt(url.searchParams.get("page") ?? "1", 10));
    const limit = Math.min(
      100,
      Math.max(1, parseInt(url.searchParams.get("limit") ?? "50", 10)),
    );
    const order = url.searchParams.get("order") === "desc" ? "desc" : "asc";
    const offset = (page - 1) * limit;

    // Count total events
    const [totalResult] = await db
      .select({ value: count() })
      .from(rfqTimeline)
      .where(eq(rfqTimeline.rfqId, id));

    const total = totalResult?.value ?? 0;

    // Fetch events
    const events = await db
      .select()
      .from(rfqTimeline)
      .where(eq(rfqTimeline.rfqId, id))
      .orderBy(
        order === "desc"
          ? desc(rfqTimeline.createdAt)
          : asc(rfqTimeline.createdAt),
      )
      .limit(limit)
      .offset(offset);

    const meta = buildPaginationMeta(total, page, limit);

    return apiPaginated(events, meta);
  }),
);
