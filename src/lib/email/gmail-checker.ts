/**
 * Gmail IMAP Email Checker
 *
 * Connects to Gmail via IMAP using App Password, fetches unread emails,
 * processes them through the AI parser, and creates RFQs.
 *
 * Uses: tdev7143@gmail.com with the existing App Password.
 * No Google Cloud setup needed — just IMAP + App Password.
 */

import { ImapFlow } from "imapflow";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { processedEmails } from "@/lib/db/schema";
import { processEmailParseJob } from "@/lib/jobs/process-email";
import { simpleParser } from "mailparser";
import type { AddressObject } from "mailparser";

// ── Types ─────────────────────────────────────────────────────────────────────

interface FetchedEmail {
  readonly messageId: string;
  readonly from: string;
  readonly to: string;
  readonly cc: string | null;
  readonly subject: string;
  readonly body: string;
  readonly bodyHtml: string | null;
  readonly date: Date;
  readonly inReplyTo: string | null;
  readonly references: string | null;
  readonly attachments: readonly {
    readonly filename: string;
    readonly mimeType: string;
    readonly size: number;
    readonly attachmentId: string;
  }[];
}

// ── IMAP Connection ──────────────────────────────────────────────────────────

function createImapClient(): ImapFlow {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error("GMAIL_USER and GMAIL_APP_PASSWORD required for IMAP");
  }

  return new ImapFlow({
    host: "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
    greetingTimeout: 60000,
    socketTimeout: 60000,
    tls: { rejectUnauthorized: false },
  });
}

// ── Check for New Emails ────────────────────────────────────────────────────

/**
 * Connect to Gmail IMAP, fetch unread emails, process each one.
 * Returns the number of new RFQs created.
 */
export async function checkForNewEmails(): Promise<{
  readonly checked: number;
  readonly processed: number;
  readonly skipped: number;
  readonly errors: number;
}> {
  const client = createImapClient();
  let checked = 0;
  let processed = 0;
  let skipped = 0;
  let errors = 0;

  try {
    await client.connect();
    console.info("[GmailChecker] Connected to IMAP");

    // Open INBOX
    const lock = await client.getMailboxLock("INBOX");

    try {
      // Fetch UNSEEN (unread) messages
      const messages: FetchedEmail[] = [];

      for await (const msg of client.fetch({ seen: false }, {
        envelope: true,
        source: true,
        uid: true,
      })) {
        checked++;

        try {
          // Parse the raw email source
          if (!msg.source) {
            console.warn(`[GmailChecker] No source for UID ${msg.uid}, skipping`);
            skipped++;
            continue;
          }
          const parsed = await simpleParser(msg.source);

          const messageId =
            parsed.messageId ??
            msg.envelope?.messageId ??
            `imap-${msg.uid}-${Date.now()}`;

          // Helper to get first address from AddressObject | AddressObject[]
          const getFirstAddr = (ao: AddressObject | AddressObject[] | undefined): { address?: string; name?: string } | undefined => {
            if (!ao) return undefined;
            const obj = Array.isArray(ao) ? ao[0] : ao;
            return obj?.value?.[0];
          };

          const fromParsed = getFirstAddr(parsed.from);
          const fromAddr = fromParsed?.address ?? msg.envelope?.from?.[0]?.address ?? "unknown@unknown.com";
          const fromName = fromParsed?.name ?? "";
          const fromFull = fromName ? `${fromName} <${fromAddr}>` : fromAddr;

          const toParsed = getFirstAddr(parsed.to);
          const toAddr = toParsed?.address ?? msg.envelope?.to?.[0]?.address ?? process.env.GMAIL_USER ?? "";

          const subject = parsed.subject ?? msg.envelope?.subject ?? "(no subject)";
          const body = parsed.text ?? "";
          const bodyHtml = parsed.html || null;
          const date = parsed.date ?? new Date();
          const inReplyTo = parsed.inReplyTo ?? null;
          const references = typeof parsed.references === "string"
            ? parsed.references
            : Array.isArray(parsed.references)
              ? parsed.references.join(" ")
              : null;

          const attachments = (parsed.attachments ?? []).map((att, i) => ({
            filename: att.filename ?? `attachment-${i}`,
            mimeType: att.contentType ?? "application/octet-stream",
            size: att.size ?? 0,
            attachmentId: att.contentId ?? `att-${i}-${Date.now()}`,
          }));

          // Get CC addresses
          const ccObj = parsed.cc;
          const ccAddrs = ccObj
            ? (Array.isArray(ccObj) ? ccObj : [ccObj])
                .flatMap((o) => o.value)
                .map((v) => v.address)
                .filter(Boolean)
                .join(", ")
            : null;

          messages.push({
            messageId,
            from: fromFull,
            to: toAddr,
            cc: ccAddrs || null,
            subject,
            body,
            bodyHtml,
            date,
            inReplyTo,
            references,
            attachments,
          });
        } catch (parseError) {
          console.error(`[GmailChecker] Failed to parse message UID ${msg.uid}:`, parseError);
          errors++;
        }
      }

      console.info(`[GmailChecker] Found ${messages.length} unread emails`);

      // Process each email
      for (const email of messages) {
        try {
          // Skip known non-RFQ senders (newsletters, marketing, noreply)
          if (isNonRFQEmail(email.from, email.subject)) {
            console.info(`[GmailChecker] Skipped non-RFQ: "${email.subject}" from ${email.from}`);
            skipped++;
            continue;
          }

          // Check if already processed
          const existing = await db
            .select({ id: processedEmails.id })
            .from(processedEmails)
            .where(eq(processedEmails.messageId, email.messageId))
            .limit(1);

          if (existing.length > 0) {
            skipped++;
            continue;
          }

          // Process through the email parse job
          await processEmailParseJob({
            messageId: email.messageId,
            threadId: email.messageId, // IMAP doesn't have thread ID
            from: email.from,
            to: email.to,
            cc: email.cc,
            subject: email.subject,
            body: email.body,
            bodyHtml: email.bodyHtml,
            receivedAt: email.date.toISOString(),
            inReplyTo: email.inReplyTo,
            references: email.references,
            attachments: email.attachments,
            rawHeaders: {},
          });

          processed++;
          console.info(`[GmailChecker] Processed: ${email.subject} from ${email.from}`);
        } catch (processError) {
          console.error(`[GmailChecker] Failed to process email "${email.subject}":`, processError);
          errors++;
        }
      }

      // Mark processed emails as SEEN (read) in Gmail
      if (messages.length > 0) {
        try {
          await client.messageFlagsAdd({ seen: false }, ["\\Seen"]);
          console.info(`[GmailChecker] Marked ${messages.length} emails as read`);
        } catch {
          console.warn("[GmailChecker] Failed to mark emails as read");
        }
      }
    } finally {
      lock.release();
    }

    await client.logout();
    console.info(`[GmailChecker] Done — checked: ${checked}, processed: ${processed}, skipped: ${skipped}, errors: ${errors}`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[GmailChecker] IMAP error: ${message}`);
    throw error;
  }

  return Object.freeze({ checked, processed, skipped, errors });
}

// ── Email Filter ────────────────────────────────────────────────────────────

/**
 * Pre-filter to skip emails that are clearly NOT RFQ requests.
 * Skips: newsletters, marketing, noreply, social notifications, automated emails.
 */
function isNonRFQEmail(from: string, subject: string): boolean {
  const fromLower = from.toLowerCase();
  const subjectLower = subject.toLowerCase();

  // Known non-RFQ sender patterns
  const skipSenderPatterns = [
    "noreply@", "no-reply@", "donotreply@",
    "newsletter@", "marketing@", "updates@", "notifications@",
    "mailer-daemon@", "postmaster@",
    "@lovable.dev", "@github.com", "@vercel.com", "@google.com",
    "@linkedin.com", "@facebook.com", "@twitter.com", "@x.com",
    "@medium.com", "@substack.com", "@mailchimp.com",
    "@sendgrid.net", "@amazonses.com", "@notion.so",
    "@slack.com", "@discord.com", "@zoom.us",
  ];

  if (skipSenderPatterns.some((p) => fromLower.includes(p))) {
    return true;
  }

  // Known non-RFQ subject patterns
  const skipSubjectPatterns = [
    "unsubscribe", "newsletter", "weekly digest",
    "verify your email", "confirm your email",
    "password reset", "security alert", "sign-in",
    "invitation to edit", "shared a document",
    "your receipt", "payment confirmation", "invoice #",
    "out of office", "automatic reply",
  ];

  if (skipSubjectPatterns.some((p) => subjectLower.includes(p))) {
    return true;
  }

  return false;
}
