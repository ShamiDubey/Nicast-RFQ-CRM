import { NextResponse } from "next/server";
import { gte, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs, aiModuleLogs } from "@/lib/db/schema";

/**
 * Vercel Cron: Weekly AI insights at Friday 6 PM IST (12:30 PM UTC).
 * Configured in vercel.json: "30 12 * * 5"
 *
 * Generates AI narrative about the week's performance.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // This week's metrics
    const [
      newRfqs,
      completedRfqs,
      rejectedRfqs,
      aiCosts,
    ] = await Promise.all([
      db.select({ count: sql<number>`count(*)` })
        .from(rfqs)
        .where(gte(rfqs.createdAt, weekAgo)),
      db.select({ count: sql<number>`count(*)` })
        .from(rfqs)
        .where(
          sql`${rfqs.status} = 'completed' AND ${rfqs.completedAt} >= ${weekAgo}`,
        ),
      db.select({ count: sql<number>`count(*)` })
        .from(rfqs)
        .where(
          sql`${rfqs.status} = 'rejected' AND ${rfqs.rejectedAt} >= ${weekAgo}`,
        ),
      db.select({
        totalCost: sql<number>`COALESCE(SUM(total_cost), 0)`,
        totalTokens: sql<number>`COALESCE(SUM(input_tokens + output_tokens), 0)`,
      })
        .from(aiModuleLogs)
        .where(gte(aiModuleLogs.createdAt, weekAgo)),
    ]);

    const weeklyData = {
      period: {
        from: weekAgo.toISOString(),
        to: now.toISOString(),
      },
      metrics: {
        newRfqs: Number(newRfqs[0]?.count ?? 0),
        completedRfqs: Number(completedRfqs[0]?.count ?? 0),
        rejectedRfqs: Number(rejectedRfqs[0]?.count ?? 0),
        aiApiCost: Number(aiCosts[0]?.totalCost ?? 0),
        aiTokensUsed: Number(aiCosts[0]?.totalTokens ?? 0),
      },
      generatedAt: now.toISOString(),
    };

    // TODO: Pass to Claude for narrative generation and send via Telegram
    console.info(`[Cron:WeeklyInsights] ${JSON.stringify(weeklyData)}`);

    return NextResponse.json({ success: true, data: weeklyData });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Cron:WeeklyInsights] Failed: ${message}`);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
