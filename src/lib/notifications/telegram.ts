import { Bot } from "grammy";
import type { Rfq } from "@/lib/db/types";

// ── Constants ─────────────────────────────────────────────────────────────────

const NOTIFICATION_TAGS = [
  "NEW RFQ",
  "ACTION REQUIRED",
  "REMINDER",
  "URGENT",
  "ESCALATION",
  "AI FLAG",
  "COMPLETED",
  "CLOSED — REJECTED",
  "INFO",
  "PENDING",
  "CHANGES REQUESTED",
  "WEEKLY DIGEST",
  "DAILY DIGEST",
] as const;

export type NotificationTag = (typeof NOTIFICATION_TAGS)[number];

/**
 * Tags that bypass DND policy and are delivered immediately.
 */
const BYPASS_DND_TAGS: ReadonlySet<NotificationTag> = new Set([
  "URGENT",
  "ESCALATION",
  "ACTION REQUIRED",
  "AI FLAG",
]);

/**
 * Default DND window (IST: 9 PM to 8 AM next day).
 * Stored as hours in UTC — adjust for IST offset (+5:30).
 */
const DND_START_HOUR_UTC = 15; // 9 PM IST = 3:30 PM UTC, rounded to 15
const DND_END_HOUR_UTC = 2; // 8 AM IST = 2:30 AM UTC, rounded to 2

const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;

// ── Types ─────────────────────────────────────────────────────────────────────

export interface TelegramSendResult {
  readonly success: boolean;
  readonly messageId: number | null;
  readonly error: string | null;
  readonly queued: boolean;
}

export interface RFQNotificationExtras {
  readonly assigneeName?: string;
  readonly deepLinkBaseUrl?: string;
  readonly additionalLines?: readonly string[];
}

interface QueuedMessage {
  readonly chatId: string;
  readonly message: string;
  readonly tag: NotificationTag;
  readonly queuedAt: Date;
}

// ── Group Name Registry ──────────────────────────────────────────────────────

const GROUP_CHANNELS: Readonly<Record<string, string>> = {
  marketing: process.env.TELEGRAM_GROUP_MARKETING ?? "",
  qnpd: process.env.TELEGRAM_GROUP_QNPD ?? "",
  admin: process.env.TELEGRAM_GROUP_ADMIN ?? "",
  leadership: process.env.TELEGRAM_GROUP_LEADERSHIP ?? "",
};

// ── Queued Messages Store (in-memory, flushed periodically) ──────────────────

let queuedMessages: readonly QueuedMessage[] = [];

// ── Bot Singleton ─────────────────────────────────────────────────────────────

let botInstance: Bot | null = null;

function getBot(): Bot {
  if (botInstance !== null) {
    return botInstance;
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error(
      "TELEGRAM_BOT_TOKEN environment variable is not set. " +
        "Please add it to your .env.local file."
    );
  }

  botInstance = new Bot(token);
  return botInstance;
}

// ── DND Policy ───────────────────────────────────────────────────────────────

function isDNDWindow(date: Date): boolean {
  const hour = date.getUTCHours();
  // DND spans midnight UTC: 15:00 UTC to 02:00 UTC (next day)
  if (DND_START_HOUR_UTC > DND_END_HOUR_UTC) {
    return hour >= DND_START_HOUR_UTC || hour < DND_END_HOUR_UTC;
  }
  return hour >= DND_START_HOUR_UTC && hour < DND_END_HOUR_UTC;
}

function shouldQueueForDND(tag: NotificationTag): boolean {
  if (BYPASS_DND_TAGS.has(tag)) {
    return false;
  }
  return isDNDWindow(new Date());
}

// ── Retry with Exponential Backoff ───────────────────────────────────────────

async function withRetry<T>(
  fn: () => Promise<T>,
  maxRetries: number = MAX_RETRIES,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < maxRetries - 1) {
        const delayMs = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError ?? new Error("Retry failed with unknown error");
}

// ── Message Formatting ───────────────────────────────────────────────────────

function formatTaggedMessage(tag: NotificationTag, message: string): string {
  return `[${tag}]\n\n${message}`;
}

/**
 * Build a consistently formatted RFQ notification message with deep link.
 */
export function formatRFQNotification(
  rfq: Pick<Rfq, "id" | "rfqNumber" | "subject" | "status" | "priority">,
  tag: NotificationTag,
  extras: RFQNotificationExtras = {},
): string {
  const deepLinkBase =
    extras.deepLinkBaseUrl ?? process.env.NEXTAUTH_URL ?? "https://crm.nicast.in";
  const deepLink = `${deepLinkBase}/rfq/${rfq.id}`;

  const lines: string[] = [
    `[${tag}]`,
    "",
    `RFQ: ${rfq.rfqNumber}`,
    `Subject: ${rfq.subject}`,
    `Status: ${rfq.status.replace(/_/g, " ").toUpperCase()}`,
    `Priority: ${rfq.priority.toUpperCase()}`,
  ];

  if (extras.assigneeName) {
    lines.push(`Assignee: ${extras.assigneeName}`);
  }

  if (extras.additionalLines) {
    lines.push("");
    for (const line of extras.additionalLines) {
      lines.push(line);
    }
  }

  lines.push("");
  lines.push(`View: ${deepLink}`);

  return lines.join("\n");
}

// ── Core Send Functions ──────────────────────────────────────────────────────

/**
 * Send a tagged Telegram DM to a user by their chat ID.
 * Respects DND policy: queues low-priority messages during DND window.
 */
export async function sendDM(
  chatId: string,
  message: string,
  tag: NotificationTag,
): Promise<TelegramSendResult> {
  if (!chatId || chatId.trim().length === 0) {
    return {
      success: false,
      messageId: null,
      error: "Chat ID is empty or missing",
      queued: false,
    };
  }

  // Check DND policy
  if (shouldQueueForDND(tag)) {
    const queuedEntry: QueuedMessage = {
      chatId,
      message,
      tag,
      queuedAt: new Date(),
    };
    queuedMessages = [...queuedMessages, queuedEntry];

    return {
      success: true,
      messageId: null,
      error: null,
      queued: true,
    };
  }

  try {
    const bot = getBot();
    const formatted = formatTaggedMessage(tag, message);

    const sentMessage = await withRetry(() =>
      bot.api.sendMessage(chatId, formatted, { parse_mode: "HTML" }),
    );

    return {
      success: true,
      messageId: sentMessage.message_id,
      error: null,
      queued: false,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[Telegram] Failed to send DM to ${chatId}: ${errorMessage}`,
    );

    return {
      success: false,
      messageId: null,
      error: errorMessage,
      queued: false,
    };
  }
}

/**
 * Send a tagged message to a named group channel.
 */
export async function sendGroup(
  groupName: string,
  message: string,
  tag: NotificationTag,
): Promise<TelegramSendResult> {
  const groupChatId = GROUP_CHANNELS[groupName];
  if (!groupChatId || groupChatId.trim().length === 0) {
    return {
      success: false,
      messageId: null,
      error: `Unknown or unconfigured group: "${groupName}"`,
      queued: false,
    };
  }

  try {
    const bot = getBot();
    const formatted = formatTaggedMessage(tag, message);

    const sentMessage = await withRetry(() =>
      bot.api.sendMessage(groupChatId, formatted, { parse_mode: "HTML" }),
    );

    return {
      success: true,
      messageId: sentMessage.message_id,
      error: null,
      queued: false,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[Telegram] Failed to send to group "${groupName}": ${errorMessage}`,
    );

    return {
      success: false,
      messageId: null,
      error: errorMessage,
      queued: false,
    };
  }
}

// ── Queued Message Flush ─────────────────────────────────────────────────────

/**
 * Flush all queued DND messages. Call this when DND window ends.
 * Returns a new array of results; does not mutate the queue in place.
 */
export async function flushQueuedMessages(): Promise<
  readonly TelegramSendResult[]
> {
  const toSend = queuedMessages;
  queuedMessages = [];

  const results: TelegramSendResult[] = [];

  for (const queued of toSend) {
    const result = await sendDM(queued.chatId, queued.message, queued.tag);
    results.push(result);
  }

  return Object.freeze(results);
}

/**
 * Get current count of queued messages (for monitoring).
 */
export function getQueuedMessageCount(): number {
  return queuedMessages.length;
}

// ── Exports ──────────────────────────────────────────────────────────────────

export { NOTIFICATION_TAGS, BYPASS_DND_TAGS, isDNDWindow, getBot };
