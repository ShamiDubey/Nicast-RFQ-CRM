import { db } from "@/lib/db";
import { rfqs } from "@/lib/db/schema";
import { eq, and, count, sql, isNotNull } from "drizzle-orm";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import { apiSuccess } from "@/lib/api/response";

// ── GET /api/dashboard/stats — KPI metrics ──────────────────────────────────

export const GET = withRateLimit(
  withAuth(
    async () => {
      // Run all KPI queries in parallel
      const [
        totalResult,
        completedResult,
        inProgressResult,
        rejectedResult,
        avgCycleTimeResult,
        slaComplianceResult,
      ] = await Promise.all([
        // Total RFQs
        db.select({ value: count() }).from(rfqs),

        // Completed RFQs
        db
          .select({ value: count() })
          .from(rfqs)
          .where(eq(rfqs.status, "completed")),

        // In progress (all active statuses)
        db
          .select({ value: count() })
          .from(rfqs)
          .where(
            sql`${rfqs.status} NOT IN ('completed', 'rejected')`,
          ),

        // Rejected RFQs
        db
          .select({ value: count() })
          .from(rfqs)
          .where(eq(rfqs.status, "rejected")),

        // Average cycle time (days) for completed RFQs
        db
          .select({
            value: sql<number>`
              COALESCE(
                AVG(
                  EXTRACT(EPOCH FROM (${rfqs.completedAt} - ${rfqs.createdAt})) / 86400
                ),
                0
              )
            `.as("avg_cycle_days"),
          })
          .from(rfqs)
          .where(
            and(
              eq(rfqs.status, "completed"),
              isNotNull(rfqs.completedAt),
            ),
          ),

        // SLA compliance: percentage of RFQs that have NOT breached SLA
        db
          .select({
            total: count(),
            breached: sql<number>`SUM(CASE WHEN ${rfqs.slaBreached} = true THEN 1 ELSE 0 END)`,
          })
          .from(rfqs)
          .where(isNotNull(rfqs.slaDeadline)),
      ]);

      const totalRfqs = totalResult[0]?.value ?? 0;
      const completed = completedResult[0]?.value ?? 0;
      const inProgress = inProgressResult[0]?.value ?? 0;
      const rejected = rejectedResult[0]?.value ?? 0;
      const avgCycleTimeDays = Number(
        Number(avgCycleTimeResult[0]?.value ?? 0).toFixed(1),
      );

      const slaTotal = slaComplianceResult[0]?.total ?? 0;
      const slaBreached = Number(slaComplianceResult[0]?.breached ?? 0);
      const slaCompliancePercent =
        slaTotal > 0
          ? Number(
              (((slaTotal - slaBreached) / slaTotal) * 100).toFixed(1),
            )
          : 100;

      return apiSuccess({
        totalRfqs,
        completed,
        inProgress,
        rejected,
        avgCycleTimeDays,
        slaCompliancePercent,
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
