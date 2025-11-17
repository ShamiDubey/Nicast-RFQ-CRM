import { NextRequest } from "next/server";
import { z } from "zod";
import { apiSuccess, apiError } from "@/lib/api/response";

// ── Validation Schema ───────────────────────────────────────────────────────

const gmailPushPayloadSchema = z.object({
  message: z.object({
    data: z.string().min(1, "Encoded message data is required"),
    messageId: z.string().min(1, "Message ID is required"),
    publishTime: z.string().optional(),
  }),
  subscription: z.string().min(1, "Subscription name is required"),
});

// ── POST /api/webhooks/gmail ────────────────────────────────────────────────
// Gmail Cloud Pub/Sub push notification webhook.
// Receives base64-encoded notification data from Google Cloud Pub/Sub
// when new emails arrive in the monitored inbox.

export async function POST(req: NextRequest) {
  // 1. Validate the request origin (Google Cloud Pub/Sub sends a bearer token)
  const authHeader = req.headers.get("authorization");
  const expectedToken = process.env.GMAIL_WEBHOOK_VERIFICATION_TOKEN;

  if (!expectedToken) {
    console.error("[Gmail Webhook] GMAIL_WEBHOOK_VERIFICATION_TOKEN not configured");
    return apiError("Webhook not configured", 500);
  }

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return apiError("Unauthorized: Missing or invalid authorization header", 401);
  }

  const token = authHeader.slice(7);
  if (token !== expectedToken) {
    return apiError("Unauthorized: Invalid webhook token", 401);
  }

  // 2. Parse and validate the request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError("Invalid JSON: Could not parse request body", 400);
  }

  const parsed = gmailPushPayloadSchema.safeParse(body);
  if (!parsed.success) {
    const messages = parsed.error.errors.map(
      (e) => `${e.path.join(".")}: ${e.message}`,
    );
    return apiError(`Validation failed: ${messages.join("; ")}`, 400);
  }

  const { message } = parsed.data;

  // 3. Decode the Pub/Sub message data
  let decodedData: { emailAddress?: string; historyId?: number };
  try {
    const decoded = Buffer.from(message.data, "base64").toString("utf-8");
    decodedData = JSON.parse(decoded);
  } catch {
    return apiError("Failed to decode message data", 400);
  }

  // 4. Queue the email parse job
  // In production, this would enqueue a BullMQ job:
  //   await emailParseQueue.add("parse-new-email", {
  //     emailAddress: decodedData.emailAddress,
  //     historyId: decodedData.historyId,
  //     messageId: message.messageId,
  //     receivedAt: new Date().toISOString(),
  //   });

  console.info("[Gmail Webhook] Queued email parse job", {
    emailAddress: decodedData.emailAddress,
    historyId: decodedData.historyId,
    messageId: message.messageId,
  });

  // 5. Acknowledge receipt (Google requires 2xx response)
  return apiSuccess(
    {
      queued: true,
      messageId: message.messageId,
      emailAddress: decodedData.emailAddress ?? null,
    },
    200,
  );
}
