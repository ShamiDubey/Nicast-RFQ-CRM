import { NextResponse } from "next/server";
import { and, eq, gte, lt, sql, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs, rfqTimeline } from "@/lib/db/schema";
import { sendGroup, type TelegramSendResult } from "@/lib/notifications/telegram";

/**
 * Vercel Cron: Daily digest at 9 AM IST (3:30 AM UTC).
 * Configured in vercel.json: "30 3 * * *"
 *
 * Sends a summary to Admin & Leadership groups via Telegram:
 * - New RFQs received yesterday
 * - RFQs completed yesterday
 * - Status change activity
 * - Current queue breakdown by stage
 * - SLA breaches
 */

// ── Types ────────────────────────────────────────────────────────────────────

interface DigestData {
  readonly newRfqsYesterday: number;
  readonly completedYesterday: number;
  readonly rejectedYesterday: number;
  readonly statusChangesYesterday: number;
  readonly queueBreakdown: {
    readonly marketingReview: number;
    readonly qnpdQuotation: number;
    readonly adminReview: number;
    readonly changesRequested: number;
    readonly negotiation: number;
    readonly pendingClientInput: number;
    readonly onHold: number;
  };
  readonly totalOpenRfqs: number;
  readonly slaBreachesTotal: number;
  readonly slaBreachesYesterday: number;
  readonly todayDeadlines: number;
  readonly generatedAt: string;
}

// ── Time Boundaries ──────────────────────────────────────────────────────────

function getYesterdayBoundaries(): {
  readonly yesterdayStart: Date;
  readonly yesterdayEnd: Date;
  readonly todayEnd: Date;
} {
  const now = new Date();

  // Yesterday 00:00:00 UTC
  const yesterdayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1),
  );

  // Today 00:00:00 UTC (end of yesterday)
  const yesterdayEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );

  // Tomorrow 00:00:00 UTC (end of today)
  const todayEnd = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );

  return { yesterdayStart, yesterdayEnd, todayEnd };
}

// ── Query Helpers ────────────────────────────────────────────────────────────

async function countNewRfqsYesterday(
  start: Date,
  end: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(and(gte(rfqs.createdAt, start), lt(rfqs.createdAt, end)));

  return Number(result[0]?.count ?? 0);
}

async function countCompletedYesterday(
  start: Date,
  end: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.status, "completed"),
        gte(rfqs.completedAt, start),
        lt(rfqs.completedAt, end),
      ),
    );

  return Number(result[0]?.count ?? 0);
}

async function countRejectedYesterday(
  start: Date,
  end: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.status, "rejected"),
        gte(rfqs.rejectedAt, start),
        lt(rfqs.rejectedAt, end),
      ),
    );

  return Number(result[0]?.count ?? 0);
}

async function countStatusChangesYesterday(
  start: Date,
  end: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqTimeline)
    .where(
      and(
        eq(rfqTimeline.eventType, "status_changed"),
        gte(rfqTimeline.createdAt, start),
        lt(rfqTimeline.createdAt, end),
      ),
    );

  return Number(result[0]?.count ?? 0);
}

interface QueueRow {
  readonly status: string;
  readonly count: number;
}

const QUEUE_STATUSES = [
  "marketing_review",
  "qnpd_quotation",
  "admin_review",
  "changes_requested",
  "negotiation",
  "pending_client_input",
  "on_hold",
] as const;

async function getQueueBreakdown(): Promise<DigestData["queueBreakdown"]> {
  const rows = await db
    .select({
      status: rfqs.status,
      count: sql<number>`count(*)`,
    })
    .from(rfqs)
    .where(inArray(rfqs.status, [...QUEUE_STATUSES]))
    .groupBy(rfqs.status);

  const statusMap = new Map<string, number>(
    rows.map((row: QueueRow) => [row.status, Number(row.count)]),
  );

  return {
    marketingReview: statusMap.get("marketing_review") ?? 0,
    qnpdQuotation: statusMap.get("qnpd_quotation") ?? 0,
    adminReview: statusMap.get("admin_review") ?? 0,
    changesRequested: statusMap.get("changes_requested") ?? 0,
    negotiation: statusMap.get("negotiation") ?? 0,
    pendingClientInput: statusMap.get("pending_client_input") ?? 0,
    onHold: statusMap.get("on_hold") ?? 0,
  };
}

async function countTotalOpenRfqs(): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(sql`${rfqs.status} NOT IN ('completed', 'rejected')`);

  return Number(result[0]?.count ?? 0);
}

async function countSlaBreachesTotal(): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.slaBreached, true),
        sql`${rfqs.status} NOT IN ('completed', 'rejected')`,
      ),
    );

  return Number(result[0]?.count ?? 0);
}

async function countSlaBreachesYesterday(
  start: Date,
  end: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqTimeline)
    .where(
      and(
        eq(rfqTimeline.eventType, "sla_breached"),
        gte(rfqTimeline.createdAt, start),
        lt(rfqTimeline.createdAt, end),
      ),
    );

  return Number(result[0]?.count ?? 0);
}

async function countTodayDeadlines(
  todayStart: Date,
  todayEnd: Date,
): Promise<number> {
  const result = await db
    .select({ count: sql<number>`count(*)` })
    .from(rfqs)
    .where(
      and(
        gte(rfqs.slaDeadline, todayStart),
        lt(rfqs.slaDeadline, todayEnd),
        sql`${rfqs.status} NOT IN ('completed', 'rejected')`,
      ),
    );

  return Number(result[0]?.count ?? 0);
}

// ── Message Formatting ───────────────────────────────────────────────────────

function formatDigestMessage(data: DigestData): string {
  const { queueBreakdown } = data;

  const yesterdayDate = new Date(
    new Date(data.generatedAt).getTime() - 24 * 60 * 60 * 1000,
  );
  const dateLabel = yesterdayDate.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const lines: readonly string[] = [
    `Daily Digest — ${dateLabel}`,
    "",
    "--- Yesterday's Activity ---",
    `  New RFQs received:   ${data.newRfqsYesterday}`,
    `  RFQs completed:      ${data.completedYesterday}`,
    `  RFQs rejected:       ${data.rejectedYesterday}`,
    `  Status changes:      ${data.statusChangesYesterday}`,
    "",
    "--- Current Queue ---",
    `  Marketing Review:    ${queueBreakdown.marketingReview}`,
    `  QNPD Quotation:     ${queueBreakdown.qnpdQuotation}`,
    `  Admin Review:        ${queueBreakdown.adminReview}`,
    `  Changes Requested:   ${queueBreakdown.changesRequested}`,
    `  Negotiation:         ${queueBreakdown.negotiation}`,
    `  Pending Client:      ${queueBreakdown.pendingClientInput}`,
    `  On Hold:             ${queueBreakdown.onHold}`,
    `  Total Open:          ${data.totalOpenRfqs}`,
    "",
    "--- SLA ---",
    `  Active breaches:     ${data.slaBreachesTotal}${data.slaBreachesTotal > 0 ? " ⚠" : ""}`,
    `  Breached yesterday:  ${data.slaBreachesYesterday}`,
    `  Deadlines today:     ${data.todayDeadlines}${data.todayDeadlines > 0 ? " (action needed)" : ""}`,
  ];

  return lines.join("\n");
}

// ── Route Handler ────────────────────────────────────────────────────────────

export async function GET(request: Request): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { yesterdayStart, yesterdayEnd, todayEnd } =
      getYesterdayBoundaries();

    // Run all queries in parallel for speed
    const [
      newRfqsYesterday,
      completedYesterday,
      rejectedYesterday,
      statusChangesYesterday,
      queueBreakdown,
      totalOpenRfqs,
      slaBreachesTotal,
      slaBreachesYesterday,
      todayDeadlines,
    ] = await Promise.all([
      countNewRfqsYesterday(yesterdayStart, yesterdayEnd),
      countCompletedYesterday(yesterdayStart, yesterdayEnd),
      countRejectedYesterday(yesterdayStart, yesterdayEnd),
      countStatusChangesYesterday(yesterdayStart, yesterdayEnd),
      getQueueBreakdown(),
      countTotalOpenRfqs(),
      countSlaBreachesTotal(),
      countSlaBreachesYesterday(yesterdayStart, yesterdayEnd),
      countTodayDeadlines(yesterdayEnd, todayEnd),
    ]);

    const digest: DigestData = {
      newRfqsYesterday,
      completedYesterday,
      rejectedYesterday,
      statusChangesYesterday,
      queueBreakdown,
      totalOpenRfqs,
      slaBreachesTotal,
      slaBreachesYesterday,
      todayDeadlines,
      generatedAt: new Date().toISOString(),
    };

    const message = formatDigestMessage(digest);

    // Send to admin and leadership Telegram groups
    const sendResults: readonly TelegramSendResult[] = await Promise.all([
      sendGroup("admin", message, "DAILY DIGEST"),
      sendGroup("leadership", message, "DAILY DIGEST"),
    ]);

    const failures = sendResults.filter((r) => !r.success);
    if (failures.length > 0) {
      const errors = failures
        .map((f) => f.error)
        .filter(Boolean)
        .join("; ");
      console.error(`[Cron:DailyDigest] Partial send failure: ${errors}`);
    }

    console.info(
      `[Cron:DailyDigest] Sent to ${sendResults.length - failures.length}/${sendResults.length} groups`,
    );

    return NextResponse.json({
      success: true,
      data: digest,
      telegram: {
        sent: sendResults.length - failures.length,
        failed: failures.length,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Cron:DailyDigest] Failed: ${message}`);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
