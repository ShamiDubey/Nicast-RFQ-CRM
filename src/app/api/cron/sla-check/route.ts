import { NextResponse } from "next/server";
import { processDueSLAReminders } from "@/lib/jobs/process-sla-reminder";
import { checkForNewEmails } from "@/lib/email/gmail-checker";

/**
 * Vercel Cron: Daily system check.
 * 1. Check Gmail for new RFQ emails
 * 2. Process due SLA reminders/escalations
 */
export async function GET(request: Request): Promise<NextResponse> {
  const authHeader = request.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const results: Record<string, unknown> = {};

  // 1. Check for new emails
  try {
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
      results.emailCheck = await checkForNewEmails();
    } else {
      results.emailCheck = { skipped: true, reason: "Gmail not configured" };
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Cron] Email check failed: ${msg}`);
    results.emailCheck = { error: msg };
  }

  // 2. Process SLA reminders
  try {
    results.slaCheck = await processDueSLAReminders();
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[Cron] SLA check failed: ${msg}`);
    results.slaCheck = { error: msg };
  }

  return NextResponse.json({
    success: true,
    data: { ...results, checkedAt: new Date().toISOString() },
  });
}
