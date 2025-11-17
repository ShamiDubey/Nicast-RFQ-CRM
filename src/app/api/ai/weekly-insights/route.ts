import { z } from "zod";
import { db } from "@/lib/db";
import { rfqs } from "@/lib/db/schema";
import { and, gte, lte, eq, count, sql, isNotNull } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation, aiRateLimit } from "@/lib/api/middleware";
import { apiSuccess } from "@/lib/api/response";

// ── Validation Schema ───────────────────────────────────────────────────────

const weeklyInsightsBodySchema = z.object({
  weekStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "weekStart must be in YYYY-MM-DD format")
    .optional(),
  includeRecommendations: z.boolean().optional().default(true),
  recipientEmails: z
    .array(z.string().email("Each recipient must be a valid email"))
    .min(1, "At least one recipient email is required")
    .optional(),
});

// ── POST /api/ai/weekly-insights — Weekly insights with real DB data ────────

export const POST = withRateLimit(
  withAuth(
    async (req, { session }) => {
      const { data, error } = await withValidation(req, weeklyInsightsBodySchema);
      if (error) return error;

      const weekStart = data.weekStart
        ? new Date(data.weekStart)
        : getLastMonday();

      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekEnd.getDate() + 7);

      // Query real metrics from the database
      const [
        totalResult,
        completedResult,
        rejectedResult,
        avgCycleResult,
        slaResult,
        activeQueueResult,
      ] = await Promise.all([
        // Total RFQs created this week
        db.select({ value: count() }).from(rfqs)
          .where(and(gte(rfqs.createdAt, weekStart), lte(rfqs.createdAt, weekEnd))),

        // Completed this week
        db.select({ value: count() }).from(rfqs)
          .where(and(eq(rfqs.status, "completed"), gte(rfqs.completedAt, weekStart), lte(rfqs.completedAt, weekEnd))),

        // Rejected this week
        db.select({ value: count() }).from(rfqs)
          .where(and(eq(rfqs.status, "rejected"), gte(rfqs.rejectedAt, weekStart), lte(rfqs.rejectedAt, weekEnd))),

        // Average cycle time for completed RFQs (hours)
        db.select({
          value: sql<number>`COALESCE(AVG(EXTRACT(EPOCH FROM (${rfqs.completedAt} - ${rfqs.createdAt})) / 3600), 0)`.as("avg_hours"),
        }).from(rfqs)
          .where(and(eq(rfqs.status, "completed"), isNotNull(rfqs.completedAt))),

        // SLA compliance (all time)
        db.select({
          total: count(),
          breached: sql<number>`SUM(CASE WHEN ${rfqs.slaBreached} = true THEN 1 ELSE 0 END)`,
        }).from(rfqs).where(isNotNull(rfqs.slaDeadline)),

        // Current active queue
        db.select({ value: count() }).from(rfqs)
          .where(sql`${rfqs.status} NOT IN ('completed', 'rejected')`),
      ]);

      const totalRfqs = Number(totalResult[0]?.value ?? 0);
      const completed = Number(completedResult[0]?.value ?? 0);
      const rejected = Number(rejectedResult[0]?.value ?? 0);
      const avgCycleHours = Number(Number(avgCycleResult[0]?.value ?? 0).toFixed(1));
      const slaTotal = Number(slaResult[0]?.total ?? 0);
      const slaBreached = Number(slaResult[0]?.breached ?? 0);
      const slaCompliance = slaTotal > 0
        ? Number((((slaTotal - slaBreached) / slaTotal) * 100).toFixed(1))
        : 100;
      const activeQueue = Number(activeQueueResult[0]?.value ?? 0);

      // Generate insights from real data
      const insights: string[] = [];
      if (totalRfqs > 0) {
        insights.push(`${totalRfqs} new RFQ${totalRfqs > 1 ? "s" : ""} received this week.`);
      }
      if (completed > 0) {
        insights.push(`${completed} RFQ${completed > 1 ? "s" : ""} completed successfully this week.`);
      }
      if (rejected > 0) {
        insights.push(`${rejected} RFQ${rejected > 1 ? "s" : ""} rejected this week.`);
      }
      if (avgCycleHours > 0) {
        insights.push(`Average cycle time: ${avgCycleHours} hours from receipt to completion.`);
      }
      if (slaCompliance < 95) {
        insights.push(`SLA compliance at ${slaCompliance}% — below 95% target. Review queue bottlenecks.`);
      } else {
        insights.push(`SLA compliance at ${slaCompliance}% — meeting target.`);
      }
      if (activeQueue > 0) {
        insights.push(`${activeQueue} RFQ${activeQueue > 1 ? "s" : ""} currently active in pipeline.`);
      }

      const recommendations: string[] = data.includeRecommendations
        ? buildRecommendations(totalRfqs, completed, rejected, avgCycleHours, slaCompliance, activeQueue)
        : [];

      return apiSuccess({
        weekStart: weekStart.toISOString().slice(0, 10),
        weekEnd: weekEnd.toISOString().slice(0, 10),
        status: "completed",
        triggeredBy: session.user.name,
        triggeredAt: new Date().toISOString(),
        summary: {
          totalRfqs,
          completed,
          rejected,
          avgCycleTimeHours: avgCycleHours,
          slaCompliancePercent: slaCompliance,
          activeQueue,
        },
        insights,
        recommendations,
        recipientEmails: data.recipientEmails ?? [],
      });
    },
    ["super_admin", "admin"],
  ),
  aiRateLimit,
);

// ── Helpers ──────────────────────────────────────────────────────────────────

function getLastMonday(): Date {
  const now = new Date();
  const day = now.getDay();
  const daysToSubtract = day === 0 ? 6 : day - 1;
  const monday = new Date(now);
  monday.setDate(monday.getDate() - daysToSubtract - 7);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function buildRecommendations(
  total: number,
  _completed: number,
  rejected: number,
  avgCycle: number,
  sla: number,
  active: number,
): string[] {
  const recs: string[] = [];

  if (total === 0) {
    recs.push("No RFQs received this week. Consider reviewing email intake configuration.");
  }
  if (avgCycle > 48) {
    recs.push("Average cycle time exceeds 48 hours. Consider adding team capacity or adjusting SLA windows.");
  }
  if (sla < 90) {
    recs.push("SLA compliance below 90%. Investigate bottleneck stages and redistribute workload.");
  }
  if (active > 10) {
    recs.push(`${active} RFQs in active queue. Prioritize critical and high-priority items first.`);
  }
  if (rejected > 0 && total > 0 && (rejected / total) > 0.3) {
    recs.push("Rejection rate above 30%. Review incoming RFQ quality and client communication.");
  }
  if (recs.length === 0) {
    recs.push("Pipeline is healthy. Continue monitoring SLA compliance and cycle times.");
  }

  return recs;
}
