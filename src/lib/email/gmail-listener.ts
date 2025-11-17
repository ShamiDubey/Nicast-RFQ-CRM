import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { processedEmails } from "@/lib/db/schema";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface GmailPushPayload {
  readonly message: {
    readonly data: string; // base64-encoded JSON
    readonly messageId: string;
    readonly publishTime: string;
  };
  readonly subscription: string;
}

export interface GmailHistoryPayload {
  readonly emailAddress: string;
  readonly historyId: number;
}

export interface DecodedEmail {
  readonly messageId: string;
  readonly threadId: string;
  readonly from: string;
  readonly to: string;
  readonly cc: string | null;
  readonly subject: string;
  readonly body: string;
  readonly bodyHtml: string | null;
  readonly date: Date;
  readonly inReplyTo: string | null;
  readonly references: string | null;
  readonly attachments: readonly EmailAttachmentMeta[];
  readonly headers: Readonly<Record<string, string>>;
}

export interface EmailAttachmentMeta {
  readonly filename: string;
  readonly mimeType: string;
  readonly size: number;
  readonly attachmentId: string;
}

export interface GmailWebhookResult {
  readonly processed: boolean;
  readonly isDuplicate: boolean;
  readonly isReplyToExisting: boolean;
  readonly emailData: DecodedEmail | null;
  readonly error: string | null;
}

interface GmailMessagePayload {
  readonly id: string;
  readonly threadId: string;
  readonly labelIds?: readonly string[];
  readonly payload: {
    readonly headers: readonly GmailHeader[];
    readonly mimeType: string;
    readonly body?: {
      readonly data?: string;
      readonly size: number;
    };
    readonly parts?: readonly GmailMessagePart[];
  };
}

interface GmailHeader {
  readonly name: string;
  readonly value: string;
}

interface GmailMessagePart {
  readonly partId: string;
  readonly mimeType: string;
  readonly filename: string;
  readonly body: {
    readonly data?: string;
    readonly size: number;
    readonly attachmentId?: string;
  };
  readonly headers?: readonly GmailHeader[];
  readonly parts?: readonly GmailMessagePart[];
}

// ── Gmail Push Signature Validation ──────────────────────────────────────────

/**
 * Validate the Gmail push notification payload structure.
 * In production, verify the JWT token from Google Cloud Pub/Sub.
 */
function validateGmailPushPayload(
  payload: unknown,
): payload is GmailPushPayload {
  if (typeof payload !== "object" || payload === null) {
    return false;
  }

  const p = payload as Record<string, unknown>;
  if (typeof p.message !== "object" || p.message === null) {
    return false;
  }

  const msg = p.message as Record<string, unknown>;
  return (
    typeof msg.data === "string" &&
    typeof msg.messageId === "string" &&
    typeof msg.publishTime === "string"
  );
}

// ── Deduplication ────────────────────────────────────────────────────────────

/**
 * Check if an email with this messageId has already been processed.
 */
export async function isAlreadyProcessed(
  messageId: string,
): Promise<boolean> {
  const existing = await db
    .select({ id: processedEmails.id })
    .from(processedEmails)
    .where(eq(processedEmails.messageId, messageId))
    .limit(1);

  return existing.length > 0;
}

// ── Email Decoding ───────────────────────────────────────────────────────────

/**
 * Decode a Gmail API message payload into structured email data.
 */
export function decodeEmailPayload(
  message: GmailMessagePayload,
): DecodedEmail {
  const headers = extractHeaders(message.payload.headers);
  const body = extractBody(message.payload);
  const bodyHtml = extractHtmlBody(message.payload);
  const attachments = extractAttachments(message.payload.parts ?? []);

  return {
    messageId: headers["Message-ID"] ?? message.id,
    threadId: message.threadId,
    from: headers["From"] ?? "",
    to: headers["To"] ?? "",
    cc: headers["Cc"] ?? null,
    subject: headers["Subject"] ?? "(No Subject)",
    body: stripQuotedReply(body),
    bodyHtml,
    date: parseEmailDate(headers["Date"]),
    inReplyTo: headers["In-Reply-To"] ?? null,
    references: headers["References"] ?? null,
    attachments,
    headers,
  };
}

function extractHeaders(
  headerList: readonly GmailHeader[],
): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const header of headerList) {
    headers[header.name] = header.value;
  }
  return headers;
}

function extractBody(
  payload: GmailMessagePayload["payload"],
): string {
  // Try direct body (simple messages)
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  // Walk MIME parts to find text/plain
  if (payload.parts) {
    const textPart = findMimePart(payload.parts, "text/plain");
    if (textPart?.body.data) {
      return decodeBase64Url(textPart.body.data);
    }
  }

  return "";
}

function extractHtmlBody(
  payload: GmailMessagePayload["payload"],
): string | null {
  if (payload.parts) {
    const htmlPart = findMimePart(payload.parts, "text/html");
    if (htmlPart?.body.data) {
      return decodeBase64Url(htmlPart.body.data);
    }
  }

  return null;
}

function findMimePart(
  parts: readonly GmailMessagePart[],
  mimeType: string,
): GmailMessagePart | null {
  for (const part of parts) {
    if (part.mimeType === mimeType) {
      return part;
    }
    if (part.parts) {
      const nested = findMimePart(part.parts, mimeType);
      if (nested) {
        return nested;
      }
    }
  }
  return null;
}

function extractAttachments(
  parts: readonly GmailMessagePart[],
): readonly EmailAttachmentMeta[] {
  const attachments: EmailAttachmentMeta[] = [];

  for (const part of parts) {
    if (part.filename && part.filename.length > 0 && part.body.attachmentId) {
      attachments.push({
        filename: part.filename,
        mimeType: part.mimeType,
        size: part.body.size,
        attachmentId: part.body.attachmentId,
      });
    }
    if (part.parts) {
      const nested = extractAttachments(part.parts);
      attachments.push(...nested);
    }
  }

  return Object.freeze(attachments);
}

// ── Quoted Reply Stripping ───────────────────────────────────────────────────

/**
 * Remove quoted email chain from reply body.
 * Handles common patterns: "On <date>, <sender> wrote:", "---", "> " prefixes.
 */
export function stripQuotedReply(body: string): string {
  // Pattern 1: "On <date>, <name> wrote:" line
  const onWrotePattern = /^On .+wrote:\s*$/m;
  const onWroteMatch = onWrotePattern.exec(body);
  if (onWroteMatch) {
    return body.slice(0, onWroteMatch.index).trim();
  }

  // Pattern 2: "---------- Forwarded message ----------"
  const forwardedIdx = body.indexOf("---------- Forwarded message ----------");
  if (forwardedIdx !== -1) {
    return body.slice(0, forwardedIdx).trim();
  }

  // Pattern 3: "---" or "___" separator lines
  const separatorPattern = /^[-_]{3,}\s*$/m;
  const separatorMatch = separatorPattern.exec(body);
  if (separatorMatch) {
    return body.slice(0, separatorMatch.index).trim();
  }

  // Pattern 4: Lines starting with ">"
  const lines = body.split("\n");
  const nonQuotedLines: string[] = [];
  let foundQuote = false;

  for (const line of lines) {
    if (line.startsWith(">")) {
      foundQuote = true;
      continue;
    }
    if (foundQuote) {
      // Stop at first quoted block
      break;
    }
    nonQuotedLines.push(line);
  }

  if (foundQuote && nonQuotedLines.length > 0) {
    return nonQuotedLines.join("\n").trim();
  }

  return body.trim();
}

// ── Reply Detection ──────────────────────────────────────────────────────────

/**
 * Check if this email is a reply to an existing RFQ auto-reply
 * by inspecting In-Reply-To and References headers.
 */
export async function detectInReplyTo(
  headers: Readonly<Record<string, string>>,
): Promise<{ isReply: boolean; rfqId: string | null }> {
  const inReplyTo = headers["In-Reply-To"];
  const references = headers["References"];

  if (!inReplyTo && !references) {
    return { isReply: false, rfqId: null };
  }

  // Check if In-Reply-To matches a previously sent message
  const referencedMessageIds = [
    ...(inReplyTo ? [inReplyTo.trim()] : []),
    ...(references ? references.split(/\s+/).map((r) => r.trim()) : []),
  ].filter((id) => id.length > 0);

  for (const refId of referencedMessageIds) {
    const matching = await db
      .select({
        rfqId: processedEmails.rfqId,
      })
      .from(processedEmails)
      .where(eq(processedEmails.messageId, refId))
      .limit(1);

    if (matching.length > 0 && matching[0]?.rfqId) {
      return { isReply: true, rfqId: matching[0].rfqId };
    }
  }

  return { isReply: false, rfqId: null };
}

// ── Main Webhook Handler ─────────────────────────────────────────────────────

/**
 * Process a Gmail push notification webhook.
 * Returns structured result indicating how the email was handled.
 */
export async function handleGmailWebhook(
  payload: unknown,
): Promise<GmailWebhookResult> {
  // Validate payload structure
  if (!validateGmailPushPayload(payload)) {
    return {
      processed: false,
      isDuplicate: false,
      isReplyToExisting: false,
      emailData: null,
      error: "Invalid Gmail push notification payload",
    };
  }

  try {
    // Decode the Pub/Sub message data
    const decodedData = decodeBase64Url(payload.message.data);
    const historyPayload: GmailHistoryPayload = JSON.parse(decodedData);

    // The push notification only tells us about history changes.
    // We need to fetch the actual message via Gmail API.
    // For now, return the history payload info for the caller to act on.
    console.info(
      `[Gmail] Push notification for ${historyPayload.emailAddress}, historyId: ${historyPayload.historyId}`,
    );

    return {
      processed: true,
      isDuplicate: false,
      isReplyToExisting: false,
      emailData: null,
      error: null,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(`[Gmail] Webhook processing error: ${errorMessage}`);

    return {
      processed: false,
      isDuplicate: false,
      isReplyToExisting: false,
      emailData: null,
      error: errorMessage,
    };
  }
}

// ── Utilities ────────────────────────────────────────────────────────────────

function decodeBase64Url(encoded: string): string {
  // Replace URL-safe chars and add padding
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf-8");
}

function parseEmailDate(dateStr: string | undefined): Date {
  if (!dateStr) {
    return new Date();
  }

  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) {
    return new Date();
  }

  return parsed;
}
