import { db } from "@/lib/db";
import { rfqs } from "@/lib/db/schema";
import { count } from "drizzle-orm";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import { apiSuccess } from "@/lib/api/response";

// ── Status display order for the pipeline funnel ─────────────────────────────

const STATUS_ORDER = [
  "email_received",
  "parsing",
  "pending_client_input",
  "marketing_review",
  "qnpd_quotation",
  "admin_review",
  "changes_requested",
  "completed",
  "rejected",
  "on_hold",
] as const;

// ── GET /api/dashboard/pipeline — Pipeline funnel (count per status) ────────

export const GET = withRateLimit(
  withAuth(
    async () => {
      // Get count per status
      const rows = await db
        .select({
          status: rfqs.status,
          count: count(),
        })
        .from(rfqs)
        .groupBy(rfqs.status);

      // Build a lookup map from the query results
      const countByStatus = new Map(
        rows.map((row) => [row.status, row.count]),
      );

      // Build the pipeline funnel in display order
      const pipeline = STATUS_ORDER.map((status) => ({
        status,
        count: countByStatus.get(status) ?? 0,
      }));

      // Calculate overall total
      const total = pipeline.reduce((sum, stage) => sum + stage.count, 0);

      return apiSuccess({
        pipeline,
        total,
      });
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
      "qnpd_engineer",
    ],
  ),
);
