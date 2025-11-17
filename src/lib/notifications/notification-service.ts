import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import {
  rfqs,
  clients,
  users,
  notificationsLog,
  rfqParts,
} from "@/lib/db/schema";
import {
  sendDM,
  sendGroup,
  formatRFQNotification,
  type NotificationTag,
  type TelegramSendResult,
} from "./telegram";

// ── Types ─────────────────────────────────────────────────────────────────────

export type ReminderType = "reminder_1" | "reminder_2" | "escalation";

export type AIFlagType = "cost_anomaly" | "duplicate" | "non_convert";

export type DecisionType = "approved" | "rejected" | "changes_requested";

interface NotificationLogInput {
  readonly userId: string;
  readonly rfqId: string | null;
  readonly channel: "telegram" | "email" | "in_app" | "sms";
  readonly subject: string;
  readonly body: string;
  readonly status: "pending" | "sent" | "delivered" | "failed";
  readonly externalId: string | null;
  readonly failureReason: string | null;
  readonly metadata: Record<string, unknown> | null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function fetchRFQWithRelations(rfqId: string) {
  const rfqRows = await db
    .select()
    .from(rfqs)
    .where(eq(rfqs.id, rfqId))
    .limit(1);

  const rfq = rfqRows[0];
  if (!rfq) {
    throw new Error(`RFQ not found: ${rfqId}`);
  }

  const clientRows = await db
    .select()
    .from(clients)
    .where(eq(clients.id, rfq.clientId))
    .limit(1);

  const client = clientRows[0] ?? null;

  const assignee = rfq.assignedTo
    ? (
        await db
          .select()
          .from(users)
          .where(eq(users.id, rfq.assignedTo))
          .limit(1)
      )[0] ?? null
    : null;

  const parts = await db
    .select()
    .from(rfqParts)
    .where(eq(rfqParts.rfqId, rfqId));

  return { rfq, client, assignee, parts } as const;
}

async function findMarketingTeamLead() {
  const leadRows = await db
    .select()
    .from(users)
    .where(
      and(eq(users.role, "marketing_lead"), eq(users.isActive, true)),
    )
    .limit(1);

  return leadRows[0] ?? null;
}

/**
 * Log a notification to the notifications_log table. Never throws —
 * logging failures are reported to console.error.
 */
async function logNotification(
  input: NotificationLogInput,
): Promise<void> {
  try {
    await db.insert(notificationsLog).values({
      userId: input.userId,
      rfqId: input.rfqId ?? undefined,
      channel: input.channel,
      status: input.status,
      subject: input.subject,
      body: input.body,
      sentAt: input.status === "sent" ? new Date() : undefined,
      failedAt: input.status === "failed" ? new Date() : undefined,
      failureReason: input.failureReason,
      externalId: input.externalId,
      metadata: input.metadata,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[NotificationService] Failed to log notification: ${message}`,
    );
  }
}

async function sendAndLog(
  userId: string,
  chatId: string | null,
  rfqId: string,
  subject: string,
  body: string,
  tag: NotificationTag,
  metadata: Record<string, unknown> = {},
): Promise<TelegramSendResult> {
  if (!chatId) {
    await logNotification({
      userId,
      rfqId,
      channel: "telegram",
      subject,
      body,
      status: "failed",
      externalId: null,
      failureReason: "User has no Telegram chat ID configured",
      metadata,
    });

    return {
      success: false,
      messageId: null,
      error: "User has no Telegram chat ID configured",
      queued: false,
    };
  }

  const result = await sendDM(chatId, body, tag);

  await logNotification({
    userId,
    rfqId,
    channel: "telegram",
    subject,
    body,
    status: result.success ? "sent" : "failed",
    externalId: result.messageId?.toString() ?? null,
    failureReason: result.error,
    metadata: { ...metadata, queued: result.queued, tag },
  });

  return result;
}

// ── Public Notification Functions ────────────────────────────────────────────

/**
 * Notify Marketing Team Lead about a newly created RFQ.
 */
export async function notifyNewRFQ(rfqId: string): Promise<void> {
  const { rfq, client, parts } = await fetchRFQWithRelations(rfqId);
  const lead = await findMarketingTeamLead();

  if (!lead) {
    console.error(
      "[NotificationService] No active Marketing Team Lead found for NEW RFQ notification",
    );
    return;
  }

  const partSummary =
    parts.length > 0
      ? parts.map((p) => `  - ${p.partName} (Qty: ${p.quantity})`).join("\n")
      : "  No parts parsed yet";

  const body = formatRFQNotification(rfq, "NEW RFQ", {
    additionalLines: [
      `Client: ${client?.companyName ?? "Unknown"}`,
      `Parts:\n${partSummary}`,
    ],
  });

  await sendAndLog(
    lead.id,
    lead.telegramChatId,
    rfqId,
    `New RFQ: ${rfq.rfqNumber}`,
    body,
    "NEW RFQ",
    { notificationType: "new_rfq" },
  );

  // Also notify the marketing group channel
  await sendGroup("marketing", body, "NEW RFQ");
}

/**
 * Notify an assignee about being assigned to an RFQ at a specific stage.
 */
export async function notifyAssignment(
  rfqId: string,
  userId: string,
  stage: string,
): Promise<void> {
  const { rfq, client } = await fetchRFQWithRelations(rfqId);

  const assigneeRows = await db
    .select()
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);

  const assignee = assigneeRows[0];
  if (!assignee) {
    console.error(
      `[NotificationService] Assignee not found: ${userId}`,
    );
    return;
  }

  const body = formatRFQNotification(rfq, "ACTION REQUIRED", {
    assigneeName: assignee.name,
    additionalLines: [
      `Client: ${client?.companyName ?? "Unknown"}`,
      `Stage: ${stage.replace(/_/g, " ").toUpperCase()}`,
      `You have been assigned to this RFQ. Please review and take action.`,
    ],
  });

  await sendAndLog(
    assignee.id,
    assignee.telegramChatId,
    rfqId,
    `Assignment: ${rfq.rfqNumber} — ${stage}`,
    body,
    "ACTION REQUIRED",
    { notificationType: "assignment", stage },
  );
}

/**
 * Send SLA reminder notification for an RFQ.
 */
export async function notifyReminder(
  rfqId: string,
  reminderType: ReminderType,
): Promise<void> {
  const { rfq, assignee } = await fetchRFQWithRelations(rfqId);

  if (!assignee) {
    console.error(
      `[NotificationService] No assignee for RFQ ${rfqId} — cannot send reminder`,
    );
    return;
  }

  const tagMap: Record<ReminderType, NotificationTag> = {
    reminder_1: "REMINDER",
    reminder_2: "URGENT",
    escalation: "ESCALATION",
  };
  const tag = tagMap[reminderType];

  const reminderLabels: Record<ReminderType, string> = {
    reminder_1: "First SLA Reminder",
    reminder_2: "Final SLA Warning — Deadline Approaching",
    escalation: "SLA BREACHED — Immediate Action Required",
  };

  const body = formatRFQNotification(rfq, tag, {
    assigneeName: assignee.name,
    additionalLines: [
      reminderLabels[reminderType],
      rfq.slaDeadline
        ? `SLA Deadline: ${rfq.slaDeadline.toISOString()}`
        : "",
    ].filter((line) => line.length > 0),
  });

  await sendAndLog(
    assignee.id,
    assignee.telegramChatId,
    rfqId,
    `${reminderLabels[reminderType]}: ${rfq.rfqNumber}`,
    body,
    tag,
    { notificationType: "sla_reminder", reminderType },
  );

  // Escalations also go to the leadership group
  if (reminderType === "escalation") {
    await sendGroup("leadership", body, "ESCALATION");
  }
}

/**
 * Notify about SLA breach / escalation.
 */
export async function notifyEscalation(rfqId: string): Promise<void> {
  await notifyReminder(rfqId, "escalation");
}

/**
 * Notify about a decision (approval, rejection, changes requested).
 */
export async function notifyDecision(
  rfqId: string,
  decision: DecisionType,
): Promise<void> {
  const { rfq, assignee, client } = await fetchRFQWithRelations(rfqId);

  const tagMap: Record<DecisionType, NotificationTag> = {
    approved: "COMPLETED",
    rejected: "CLOSED — REJECTED",
    changes_requested: "CHANGES REQUESTED",
  };
  const tag = tagMap[decision];

  const decisionLabels: Record<DecisionType, string> = {
    approved: "Quotation APPROVED",
    rejected: "RFQ REJECTED",
    changes_requested: "Changes Requested — Revision Needed",
  };

  // Notify the assignee if one exists
  if (assignee) {
    const body = formatRFQNotification(rfq, tag, {
      assigneeName: assignee.name,
      additionalLines: [
        `Client: ${client?.companyName ?? "Unknown"}`,
        decisionLabels[decision],
      ],
    });

    await sendAndLog(
      assignee.id,
      assignee.telegramChatId,
      rfqId,
      `Decision: ${rfq.rfqNumber} — ${decision}`,
      body,
      tag,
      { notificationType: "decision", decision },
    );
  }

  // Also notify the marketing group
  const groupBody = formatRFQNotification(rfq, tag, {
    additionalLines: [
      `Client: ${client?.companyName ?? "Unknown"}`,
      decisionLabels[decision],
    ],
  });
  await sendGroup("marketing", groupBody, tag);
}

/**
 * Notify that a quotation has been dispatched to the client.
 */
export async function notifyCompletion(rfqId: string): Promise<void> {
  const { rfq, client, assignee } = await fetchRFQWithRelations(rfqId);

  const body = formatRFQNotification(rfq, "COMPLETED", {
    assigneeName: assignee?.name,
    additionalLines: [
      `Client: ${client?.companyName ?? "Unknown"}`,
      "Quotation has been dispatched to the client.",
      rfq.finalQuotedValue
        ? `Quoted Value: INR ${rfq.finalQuotedValue}`
        : "",
    ].filter((line) => line.length > 0),
  });

  // Notify assignee
  if (assignee) {
    await sendAndLog(
      assignee.id,
      assignee.telegramChatId,
      rfqId,
      `Completed: ${rfq.rfqNumber}`,
      body,
      "COMPLETED",
      { notificationType: "completion" },
    );
  }

  // Notify marketing and leadership groups
  await sendGroup("marketing", body, "COMPLETED");
  await sendGroup("leadership", body, "COMPLETED");
}

/**
 * Notify about an AI-flagged issue (cost anomaly, duplicate, non-convert).
 */
export async function notifyAIFlag(
  rfqId: string,
  flagType: AIFlagType,
  details: string,
): Promise<void> {
  const { rfq, assignee, client } = await fetchRFQWithRelations(rfqId);

  const flagLabels: Record<AIFlagType, string> = {
    cost_anomaly: "Cost Anomaly Detected",
    duplicate: "Potential Duplicate RFQ Detected",
    non_convert: "Low Conversion Probability",
  };

  const body = formatRFQNotification(rfq, "AI FLAG", {
    assigneeName: assignee?.name,
    additionalLines: [
      `Client: ${client?.companyName ?? "Unknown"}`,
      `AI Flag: ${flagLabels[flagType]}`,
      `Details: ${details}`,
    ],
  });

  // Notify assignee if present
  if (assignee) {
    await sendAndLog(
      assignee.id,
      assignee.telegramChatId,
      rfqId,
      `AI Flag: ${rfq.rfqNumber} — ${flagType}`,
      body,
      "AI FLAG",
      { notificationType: "ai_flag", flagType, details },
    );
  }

  // Also notify the marketing lead
  const lead = await findMarketingTeamLead();
  if (lead && lead.id !== assignee?.id) {
    await sendAndLog(
      lead.id,
      lead.telegramChatId,
      rfqId,
      `AI Flag: ${rfq.rfqNumber} — ${flagType}`,
      body,
      "AI FLAG",
      { notificationType: "ai_flag", flagType, details },
    );
  }
}
