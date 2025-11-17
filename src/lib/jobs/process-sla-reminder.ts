/**
 * SLA reminder processor — called by Vercel Cron via /api/cron/sla-check.
 * Replaces the BullMQ sla-reminder worker.
 *
 * Instead of individual delayed jobs per RFQ, this checks all active RFQs
 * every 15 minutes and sends any due reminders. This is more reliable
 * (survives restarts, idempotent) and works on serverless.
 */

import { eq, and, lte, isNull, sql, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs } from "@/lib/db/schema";
import { dispatchAsync } from "@/lib/queue/dispatcher";
import { processNotificationJob } from "./send-notification";

/** Stages that have SLA tracking. */
type RfqStatus =
  | "email_received"
  | "parsing"
  | "pending_client_input"
  | "marketing_review"
  | "qnpd_quotation"
  | "admin_review"
  | "changes_requested"
  | "negotiation"
  | "completed"
  | "rejected"
  | "on_hold";

const SLA_STAGES: RfqStatus[] = ["marketing_review", "qnpd_quotation", "admin_review"];

/**
 * Process all due SLA reminders. Called by Vercel Cron every 15 minutes.
 */
export async function processDueSLAReminders(): Promise<{
  readonly reminder1Count: number;
  readonly reminder2Count: number;
  readonly escalationCount: number;
}> {
  const now = new Date();
  let reminder1Count = 0;
  let reminder2Count = 0;
  let escalationCount = 0;

  // Find RFQs with unsent reminder_1 that is due
  const dueReminder1 = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        inArray(rfqs.status, SLA_STAGES),
        eq(rfqs.slaReminder1Sent, false),
        lte(rfqs.slaReminder1At, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaReminder1At} IS NOT NULL`,
      ),
    );

  for (const rfq of dueReminder1) {
    await db
      .update(rfqs)
      .set({ slaReminder1Sent: true })
      .where(eq(rfqs.id, rfq.id));

    dispatchAsync("sla-reminder-1", processNotificationJob, {
      type: "reminder",
      rfqId: rfq.id,
      reminderType: "reminder_1",
    });
    reminder1Count++;
  }

  // Find RFQs with unsent reminder_2 that is due
  const dueReminder2 = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        inArray(rfqs.status, SLA_STAGES),
        eq(rfqs.slaReminder2Sent, false),
        lte(rfqs.slaReminder2At, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaReminder2At} IS NOT NULL`,
      ),
    );

  for (const rfq of dueReminder2) {
    await db
      .update(rfqs)
      .set({ slaReminder2Sent: true })
      .where(eq(rfqs.id, rfq.id));

    dispatchAsync("sla-reminder-2", processNotificationJob, {
      type: "reminder",
      rfqId: rfq.id,
      reminderType: "reminder_2",
    });
    reminder2Count++;
  }

  // Find RFQs with unsent escalation that is due
  const dueEscalation = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        inArray(rfqs.status, SLA_STAGES),
        eq(rfqs.slaEscalationSent, false),
        lte(rfqs.slaEscalationAt, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaEscalationAt} IS NOT NULL`,
      ),
    );

  for (const rfq of dueEscalation) {
    await db
      .update(rfqs)
      .set({ slaEscalationSent: true, slaBreached: true })
      .where(eq(rfqs.id, rfq.id));

    dispatchAsync("sla-escalation", processNotificationJob, {
      type: "escalation",
      rfqId: rfq.id,
    });
    escalationCount++;
  }

  console.info(
    `[SLA Check] Processed: ${reminder1Count} reminder_1, ${reminder2Count} reminder_2, ${escalationCount} escalations`,
  );

  return Object.freeze({ reminder1Count, reminder2Count, escalationCount });
}
