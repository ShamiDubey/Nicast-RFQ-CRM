import { eq, and, lte, isNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { holidays, rfqs, rfqTimeline } from "@/lib/db/schema";
import {
  addDays,
  isWeekend,
  startOfDay,
  format,
} from "date-fns";

// ── SLA Configuration ────────────────────────────────────────────────────────

/**
 * SLA durations in business hours per stage.
 * Client spec: Marketing 2 days (48hr) + QNPD 3 days (72hr) + Admin 1 day (24hr) = 144hr total
 */
const SLA_DURATIONS: Readonly<Record<string, number>> = {
  marketing_review: 48,  // 2 business days
  qnpd_quotation: 72,   // 3 business days (client spec)
  admin_review: 24,      // 1 business day
};

/**
 * Reminder offsets in business hours from the start of each stage.
 * - Marketing (48hr): reminder at 50%, urgent at 87%, escalation at 100%
 * - QNPD (72hr): reminder at day 1, urgent at day 2.5, escalation at day 3
 * - Admin (24hr): reminder at 83%, urgent at 96%, escalation at 100%
 */
const REMINDER_OFFSETS: Readonly<
  Record<string, Readonly<Record<string, number>>>
> = {
  marketing_review: {
    reminder_1: 24,   // 1 day in (50%)
    reminder_2: 42,   // 6hr before deadline
    escalation: 48,   // deadline
  },
  qnpd_quotation: {
    reminder_1: 24,   // 1 day in (33%)
    reminder_2: 60,   // 12hr before deadline (day 2.5)
    escalation: 72,   // deadline (day 3)
  },
  admin_review: {
    reminder_1: 18,   // 6hr before deadline
    reminder_2: 22,   // 2hr before deadline
    escalation: 24,   // deadline
  },
};

/** Business hours: 9 AM to 6 PM IST (standard Indian working hours). */
const BUSINESS_HOUR_START = 9;
const BUSINESS_HOUR_END = 18;

// ── Types ─────────────────────────────────────────────────────────────────────

export type ReminderType = "reminder_1" | "reminder_2" | "escalation";

export interface SLADeadlines {
  readonly slaDeadline: Date;
  readonly reminder1At: Date;
  readonly reminder2At: Date;
  readonly escalationAt: Date;
}

// ── Holiday Cache ────────────────────────────────────────────────────────────

let holidayCache: ReadonlySet<string> | null = null;
let holidayCacheYear: number | null = null;

async function getHolidayDates(year: number): Promise<ReadonlySet<string>> {
  if (holidayCache !== null && holidayCacheYear === year) {
    return holidayCache;
  }

  const holidayRows = await db
    .select({ date: holidays.date })
    .from(holidays)
    .where(
      and(
        eq(holidays.year, year),
        eq(holidays.isActive, true),
      ),
    );

  const dateSet = new Set(
    holidayRows.map((h) => h.date),
  );

  holidayCache = Object.freeze(dateSet) as ReadonlySet<string>;
  holidayCacheYear = year;

  return holidayCache;
}

// ── Business Hour Utilities ──────────────────────────────────────────────────

/**
 * Check if a given date falls on a holiday (from the holidays table).
 */
export async function isHoliday(date: Date): Promise<boolean> {
  const dateStr = format(date, "yyyy-MM-dd");
  const holidayDates = await getHolidayDates(date.getFullYear());
  return holidayDates.has(dateStr);
}

/**
 * Check if the given date is a business hour (not weekend, not holiday,
 * and within 9 AM - 6 PM IST).
 */
export async function isBusinessHour(date: Date): Promise<boolean> {
  if (isWeekend(date)) {
    return false;
  }

  if (await isHoliday(date)) {
    return false;
  }

  // Convert to IST (UTC+5:30)
  const istOffset = 5.5 * 60 * 60 * 1000;
  const istDate = new Date(date.getTime() + istOffset);
  const hour = istDate.getUTCHours();

  return hour >= BUSINESS_HOUR_START && hour < BUSINESS_HOUR_END;
}

/**
 * Calculate the actual calendar deadline from a start date and
 * a number of business hours, excluding weekends and holidays.
 */
export async function calculateSLADeadline(
  startDate: Date,
  durationHours: number,
): Promise<Date> {
  let remainingHours = durationHours;
  let current = new Date(startDate.getTime());

  // Convert to IST for business hour calculations
  const istOffset = 5.5 * 60 * 60 * 1000;

  while (remainingHours > 0) {
    const istCurrent = new Date(current.getTime() + istOffset);
    const currentHour = istCurrent.getUTCHours();
    const currentMinute = istCurrent.getUTCMinutes();

    // Skip weekends
    if (isWeekend(current)) {
      current = getNextBusinessDayStart(current, istOffset);
      continue;
    }

    // Skip holidays
    if (await isHoliday(current)) {
      current = getNextBusinessDayStart(current, istOffset);
      continue;
    }

    // Before business hours — jump to start of business day
    if (currentHour < BUSINESS_HOUR_START) {
      const hoursToStart =
        BUSINESS_HOUR_START - currentHour - currentMinute / 60;
      current = new Date(current.getTime() + hoursToStart * 3600 * 1000);
      continue;
    }

    // After business hours — jump to next business day
    if (currentHour >= BUSINESS_HOUR_END) {
      current = getNextBusinessDayStart(current, istOffset);
      continue;
    }

    // Within business hours — consume as many hours as possible today
    const hoursLeftToday = BUSINESS_HOUR_END - currentHour - currentMinute / 60;
    const hoursToConsume = Math.min(remainingHours, hoursLeftToday);

    current = new Date(current.getTime() + hoursToConsume * 3600 * 1000);
    remainingHours -= hoursToConsume;
  }

  return current;
}

function getNextBusinessDayStart(date: Date, istOffset: number): Date {
  // Move to next day at business hour start in IST
  const nextDay = addDays(startOfDay(date), 1);
  // Set to 9 AM IST = 3:30 AM UTC
  const startUtcMs =
    nextDay.getTime() + BUSINESS_HOUR_START * 3600 * 1000 - istOffset;
  return new Date(startUtcMs);
}

// ── SLA Timer Management (DB-based, no BullMQ) ─────────────────────────────

/**
 * Calculate and store SLA deadlines when an RFQ enters a timed stage.
 * Instead of creating BullMQ delayed jobs, we store the reminder/escalation
 * timestamps in the RFQ record. A Vercel Cron job checks these periodically.
 */
export async function startSLATimers(
  rfqId: string,
  stage: string,
): Promise<SLADeadlines | null> {
  const offsets = REMINDER_OFFSETS[stage];
  if (!offsets) {
    console.warn(
      `[SLA Engine] No reminder offsets configured for stage: ${stage}`,
    );
    return null;
  }

  const now = new Date();

  // Calculate all deadline timestamps
  const [reminder1At, reminder2At, escalationAt, slaDeadline] =
    await Promise.all([
      calculateSLADeadline(now, offsets.reminder_1!),
      calculateSLADeadline(now, offsets.reminder_2!),
      calculateSLADeadline(now, offsets.escalation!),
      calculateSLADeadline(now, SLA_DURATIONS[stage]!),
    ]);

  // Store deadlines in the RFQ record
  await db
    .update(rfqs)
    .set({
      slaDeadline,
      slaReminder1At: reminder1At,
      slaReminder2At: reminder2At,
      slaEscalationAt: escalationAt,
      slaReminder1Sent: false,
      slaReminder2Sent: false,
      slaEscalationSent: false,
      slaBreached: false,
      slaPausedAt: null,
      slaPausedRemainingMs: null,
      updatedAt: now,
    })
    .where(eq(rfqs.id, rfqId));

  // Log SLA start in timeline
  await db.insert(rfqTimeline).values({
    rfqId,
    eventType: "sla_warning",
    title: "SLA timer started",
    description: `SLA timer started for ${stage}: deadline at ${slaDeadline.toISOString()}`,
    metadata: {
      stage,
      slaDeadline: slaDeadline.toISOString(),
      reminder1At: reminder1At.toISOString(),
      reminder2At: reminder2At.toISOString(),
      escalationAt: escalationAt.toISOString(),
    },
  });

  console.info(
    `[SLA Engine] Timers set for RFQ ${rfqId} stage ${stage}: ` +
      `deadline=${slaDeadline.toISOString()}`,
  );

  return Object.freeze({ slaDeadline, reminder1At, reminder2At, escalationAt });
}

/**
 * Clear SLA timers when RFQ advances to a new stage.
 */
export async function cancelSLATimers(rfqId: string): Promise<void> {
  await db
    .update(rfqs)
    .set({
      slaDeadline: null,
      slaReminder1At: null,
      slaReminder2At: null,
      slaEscalationAt: null,
      slaReminder1Sent: false,
      slaReminder2Sent: false,
      slaEscalationSent: false,
      slaPausedAt: null,
      slaPausedRemainingMs: null,
    })
    .where(eq(rfqs.id, rfqId));

  console.info(`[SLA Engine] Cancelled SLA timers for RFQ ${rfqId}`);
}

/**
 * Pause SLA timers when an RFQ is put on hold.
 * Stores the remaining time so it can be resumed later.
 */
export async function pauseSLA(rfqId: string): Promise<void> {
  const now = new Date();
  const rfqRows = await db
    .select({
      slaDeadline: rfqs.slaDeadline,
    })
    .from(rfqs)
    .where(eq(rfqs.id, rfqId))
    .limit(1);

  const rfq = rfqRows[0];
  if (!rfq?.slaDeadline) {
    return;
  }

  const remainingMs = Math.max(0, rfq.slaDeadline.getTime() - now.getTime());

  await db
    .update(rfqs)
    .set({
      slaPausedAt: now,
      slaPausedRemainingMs: remainingMs,
    })
    .where(eq(rfqs.id, rfqId));

  console.info(
    `[SLA Engine] Paused SLA for RFQ ${rfqId}, remaining: ${Math.round(remainingMs / 1000)}s`,
  );
}

/**
 * Resume paused SLA timers.
 */
export async function resumeSLA(
  rfqId: string,
  stage: string,
): Promise<void> {
  const rfqRows = await db
    .select({
      slaPausedRemainingMs: rfqs.slaPausedRemainingMs,
    })
    .from(rfqs)
    .where(eq(rfqs.id, rfqId))
    .limit(1);

  const rfq = rfqRows[0];
  if (!rfq?.slaPausedRemainingMs) {
    // No paused state — start fresh timers
    await startSLATimers(rfqId, stage);
    return;
  }

  const remainingHours = rfq.slaPausedRemainingMs / (3600 * 1000);
  const now = new Date();
  const newDeadline = new Date(now.getTime() + rfq.slaPausedRemainingMs);

  // Recalculate reminder times proportionally
  const totalSlaHours = SLA_DURATIONS[stage] ?? 24;
  const offsets = REMINDER_OFFSETS[stage];
  if (!offsets) {
    return;
  }

  const ratio = remainingHours / totalSlaHours;

  await db
    .update(rfqs)
    .set({
      slaDeadline: newDeadline,
      slaReminder1At: new Date(now.getTime() + ratio * (offsets.reminder_1! * 3600 * 1000)),
      slaReminder2At: new Date(now.getTime() + ratio * (offsets.reminder_2! * 3600 * 1000)),
      slaEscalationAt: newDeadline,
      slaPausedAt: null,
      slaPausedRemainingMs: null,
    })
    .where(eq(rfqs.id, rfqId));

  console.info(
    `[SLA Engine] Resumed SLA for RFQ ${rfqId}, new deadline: ${newDeadline.toISOString()}`,
  );
}

/**
 * Check all active RFQs for due reminders and escalations.
 * Called by Vercel Cron every 15 minutes.
 * Returns the number of reminders sent.
 */
export async function checkAndSendDueReminders(): Promise<number> {
  const now = new Date();
  let sentCount = 0;

  // Find RFQs with unsent reminder_1 that is due
  const dueReminder1 = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.slaReminder1Sent, false),
        lte(rfqs.slaReminder1At, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaReminder1At} IS NOT NULL`,
      ),
    );

  for (const rfq of dueReminder1) {
    await markReminderSent(rfq.id, "reminder_1");
    sentCount++;
  }

  // Find RFQs with unsent reminder_2 that is due
  const dueReminder2 = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.slaReminder2Sent, false),
        lte(rfqs.slaReminder2At, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaReminder2At} IS NOT NULL`,
      ),
    );

  for (const rfq of dueReminder2) {
    await markReminderSent(rfq.id, "reminder_2");
    sentCount++;
  }

  // Find RFQs with unsent escalation that is due
  const dueEscalation = await db
    .select({ id: rfqs.id, status: rfqs.status })
    .from(rfqs)
    .where(
      and(
        eq(rfqs.slaEscalationSent, false),
        lte(rfqs.slaEscalationAt, now),
        isNull(rfqs.slaPausedAt),
        sql`${rfqs.slaEscalationAt} IS NOT NULL`,
      ),
    );

  for (const rfq of dueEscalation) {
    await db
      .update(rfqs)
      .set({ slaBreached: true, slaEscalationSent: true })
      .where(eq(rfqs.id, rfq.id));
    sentCount++;
  }

  if (sentCount > 0) {
    console.info(`[SLA Engine] Sent ${sentCount} due reminders/escalations`);
  }

  return sentCount;
}

async function markReminderSent(
  rfqId: string,
  reminderType: ReminderType,
): Promise<void> {
  const field =
    reminderType === "reminder_1"
      ? { slaReminder1Sent: true }
      : reminderType === "reminder_2"
        ? { slaReminder2Sent: true }
        : { slaEscalationSent: true };

  await db
    .update(rfqs)
    .set(field)
    .where(eq(rfqs.id, rfqId));
}

// ── Utilities ────────────────────────────────────────────────────────────────

/**
 * Get the SLA duration in hours for a given stage.
 * Returns null if the stage has no SLA.
 */
export function getSLADuration(stage: string): number | null {
  return SLA_DURATIONS[stage] ?? null;
}

/**
 * Invalidate the holiday cache. Call when holidays are updated.
 */
export function invalidateHolidayCache(): void {
  holidayCache = null;
  holidayCacheYear = null;
}
