import nodemailer from "nodemailer";
import type { Transporter } from "nodemailer";
import { db } from "@/lib/db";
import { notificationsLog } from "@/lib/db/schema";

// ── Constants ─────────────────────────────────────────────────────────────────

const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;

// ── Gmail SMTP Transporter (Nodemailer) ─────────────────────────────────────

let transporterInstance: Transporter | null = null;

function getTransporter(): Transporter {
  if (transporterInstance !== null) {
    return transporterInstance;
  }

  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    throw new Error(
      "GMAIL_USER and GMAIL_APP_PASSWORD environment variables are required. " +
        "Generate an App Password at myaccount.google.com → Security → App passwords.",
    );
  }

  transporterInstance = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass },
  });

  return transporterInstance;
}

function getFromAddress(): string {
  return `"Nicast CRM" <${process.env.GMAIL_USER ?? "tdev7143@gmail.com"}>`;
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface EmailSendResult {
  readonly success: boolean;
  readonly emailId: string | null;
  readonly error: string | null;
}

interface SendEmailParams {
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly attachments?: readonly EmailAttachment[];
  readonly replyTo?: string;
}

interface EmailAttachment {
  readonly filename: string;
  readonly content?: Buffer;
  readonly path?: string;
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

// ── Core Send Function ──────────────────────────────────────────────────────

async function sendEmail(params: SendEmailParams): Promise<EmailSendResult> {
  try {
    const transporter = getTransporter();

    const result = await withRetry(() =>
      transporter.sendMail({
        from: getFromAddress(),
        to: params.to,
        subject: params.subject,
        html: params.html,
        replyTo: params.replyTo,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
          path: a.path,
        })),
      }),
    );

    return {
      success: true,
      emailId: result.messageId ?? null,
      error: null,
    };
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(`[Email] Failed to send to ${params.to}: ${errorMessage}`);

    return {
      success: false,
      emailId: null,
      error: errorMessage,
    };
  }
}

// ── Log Email Notification ───────────────────────────────────────────────────

async function logEmailNotification(
  rfqId: string,
  userId: string,
  subject: string,
  body: string,
  result: EmailSendResult,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    await db.insert(notificationsLog).values({
      userId,
      rfqId,
      channel: "email",
      status: result.success ? "sent" : "failed",
      subject,
      body,
      sentAt: result.success ? new Date() : undefined,
      failedAt: result.success ? undefined : new Date(),
      failureReason: result.error,
      externalId: result.emailId,
      metadata,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);
    console.error(`[Email] Failed to log notification: ${message}`);
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Send a "missing information" request email to the client.
 */
export async function sendMissingInfoRequest(
  rfqId: string,
  clientEmail: string,
  missingFields: readonly string[],
  emailBody: string,
): Promise<EmailSendResult> {
  const fieldList = missingFields
    .map((field) => `<li>${escapeHtml(field)}</li>`)
    .join("");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; padding: 32px;">
      <div style="border-bottom: 3px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px;">
        <h1 style="color: #1a1a2e; font-size: 20px; margin: 0;">Nicast Manufacturing</h1>
        <p style="color: #6b6b82; font-size: 12px; margin: 4px 0 0;">Precision Engineering</p>
      </div>
      <h2 style="color: #1a1a2e; font-size: 18px;">Additional Information Required</h2>
      <p style="color: #333; line-height: 1.6;">${escapeHtml(emailBody)}</p>
      <p style="color: #333; line-height: 1.6;">To proceed with your quotation request, we need the following:</p>
      <ul style="color: #333; line-height: 1.8; padding-left: 20px;">${fieldList}</ul>
      <p style="color: #333; line-height: 1.6;">Please reply to this email with the requested details.</p>
      <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
      <p style="color: #999; font-size: 11px;">
        Nicast Precision Engineering Pvt. Ltd. | RFQ Ref: ${escapeHtml(rfqId.slice(0, 8))}<br/>
        This is an automated message from Nicast CRM.
      </p>
    </div>
  `;

  const result = await sendEmail({
    to: clientEmail,
    subject: `Action Required: Additional Information Needed — RFQ ${rfqId.slice(0, 8)}`,
    html,
    replyTo: process.env.GMAIL_USER ?? "tdev7143@gmail.com",
  });

  const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";
  await logEmailNotification(
    rfqId,
    SYSTEM_USER_ID,
    "Missing Info Request",
    emailBody,
    result,
    { type: "missing_info", clientEmail, missingFields },
  );

  return result;
}

/**
 * Send a 48-hour follow-up email to the client.
 */
export async function sendFollowUp(
  rfqId: string,
  clientEmail: string,
): Promise<EmailSendResult> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; padding: 32px;">
      <div style="border-bottom: 3px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px;">
        <h1 style="color: #1a1a2e; font-size: 20px; margin: 0;">Nicast Manufacturing</h1>
        <p style="color: #6b6b82; font-size: 12px; margin: 4px 0 0;">Precision Engineering</p>
      </div>
      <h2 style="color: #1a1a2e; font-size: 18px;">Follow-Up: Your Quotation Request</h2>
      <p style="color: #333; line-height: 1.6;">Dear Customer,</p>
      <p style="color: #333; line-height: 1.6;">
        We noticed we are still awaiting some information regarding your
        recent quotation request. To ensure timely processing, please provide
        the requested details at your earliest convenience.
      </p>
      <p style="color: #333; line-height: 1.6;">
        If you have already sent the information, please disregard this email.
        We will process your request promptly.
      </p>
      <p style="color: #333; line-height: 1.6;">Thank you for choosing Nicast.</p>
      <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
      <p style="color: #999; font-size: 11px;">
        Nicast Precision Engineering Pvt. Ltd. | RFQ Ref: ${escapeHtml(rfqId.slice(0, 8))}<br/>
        This is an automated message from Nicast CRM.
      </p>
    </div>
  `;

  const result = await sendEmail({
    to: clientEmail,
    subject: `Follow-Up: Your Quotation Request — RFQ ${rfqId.slice(0, 8)}`,
    html,
    replyTo: process.env.GMAIL_USER ?? "tdev7143@gmail.com",
  });

  const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";
  await logEmailNotification(
    rfqId,
    SYSTEM_USER_ID,
    "48hr Follow-Up",
    "Automated follow-up email sent to client",
    result,
    { type: "follow_up", clientEmail },
  );

  return result;
}

/**
 * Send the final quotation email with PDF attachment.
 */
export async function sendQuotation(
  rfqId: string,
  clientEmail: string,
  quotationNumber: string,
  pdfBuffer?: Buffer,
  pdfUrl?: string,
): Promise<EmailSendResult> {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; padding: 32px;">
      <div style="border-bottom: 3px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px;">
        <h1 style="color: #1a1a2e; font-size: 20px; margin: 0;">Nicast Manufacturing</h1>
        <p style="color: #6b6b82; font-size: 12px; margin: 4px 0 0;">Precision Engineering</p>
      </div>
      <h2 style="color: #1a1a2e; font-size: 18px;">Your Quotation is Ready</h2>
      <p style="color: #333; line-height: 1.6;">Dear Customer,</p>
      <p style="color: #333; line-height: 1.6;">
        Thank you for your enquiry. Please find attached the quotation
        <strong>${escapeHtml(quotationNumber)}</strong> for your recent request.
      </p>
      <p style="color: #333; line-height: 1.6;">
        This quotation is valid for 30 days from the date of issue.
        If you have any questions or would like to discuss, please
        do not hesitate to contact us.
      </p>
      <p style="color: #333; line-height: 1.6;">We look forward to working with you.</p>
      <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
      <p style="color: #999; font-size: 11px;">
        Nicast Precision Engineering Pvt. Ltd. | Quotation: ${escapeHtml(quotationNumber)}<br/>
        RFQ Ref: ${escapeHtml(rfqId.slice(0, 8))} | This is an automated message from Nicast CRM.
      </p>
    </div>
  `;

  const attachments: EmailAttachment[] = [];
  if (pdfBuffer) {
    attachments.push({
      filename: `${quotationNumber}.pdf`,
      content: pdfBuffer,
    });
  } else if (pdfUrl) {
    attachments.push({
      filename: `${quotationNumber}.pdf`,
      path: pdfUrl,
    });
  }

  const result = await sendEmail({
    to: clientEmail,
    subject: `Quotation ${quotationNumber} — Nicast Manufacturing`,
    html,
    replyTo: process.env.GMAIL_USER ?? "tdev7143@gmail.com",
    attachments,
  });

  const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";
  await logEmailNotification(
    rfqId,
    SYSTEM_USER_ID,
    "Quotation Dispatched",
    `Quotation ${quotationNumber} sent to client`,
    result,
    { type: "quotation", clientEmail, quotationNumber },
  );

  return result;
}

/**
 * Send a generic email (for internal notifications, test emails, etc.)
 */
export async function sendGenericEmail(
  to: string,
  subject: string,
  html: string,
): Promise<EmailSendResult> {
  return sendEmail({ to, subject, html });
}

// ── Utilities ────────────────────────────────────────────────────────────────

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
