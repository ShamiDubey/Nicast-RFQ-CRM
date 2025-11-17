/**
 * Serverless Job Dispatcher
 *
 * Replaces BullMQ with a Vercel-compatible approach:
 * - Immediate jobs run inline (notifications, embeddings)
 * - Scheduled jobs use Vercel Cron + DB-stored deadlines
 * - Optional QStash support for fire-and-forget async (add QSTASH_TOKEN to enable)
 */

// ── Job Data Types (preserved from original queues.ts) ──────────────────────

export interface EmailParseJobData {
  readonly messageId: string;
  readonly threadId: string;
  readonly from: string;
  readonly to: string;
  readonly cc: string | null;
  readonly subject: string;
  readonly body: string;
  readonly bodyHtml: string | null;
  readonly receivedAt: string;
  readonly inReplyTo: string | null;
  readonly references: string | null;
  readonly attachments: readonly {
    readonly filename: string;
    readonly mimeType: string;
    readonly size: number;
    readonly attachmentId: string;
  }[];
  readonly rawHeaders: Record<string, string>;
}

export interface SLAReminderJobData {
  readonly rfqId: string;
  readonly reminderType: "reminder_1" | "reminder_2" | "escalation";
  readonly stage: string;
  readonly expectedStatus: string;
  readonly createdAt: string;
}

export interface EmbeddingJobData {
  readonly rfqId: string;
  readonly contentType: string;
  readonly content: string;
}

export interface NotificationJobData {
  readonly type:
    | "new_rfq"
    | "assignment"
    | "reminder"
    | "escalation"
    | "decision"
    | "completion"
    | "ai_flag";
  readonly rfqId: string;
  readonly userId?: string;
  readonly stage?: string;
  readonly reminderType?: "reminder_1" | "reminder_2" | "escalation";
  readonly decision?: "approved" | "rejected" | "changes_requested";
  readonly flagType?: "cost_anomaly" | "duplicate" | "non_convert";
  readonly details?: string;
}

// ── Dispatcher ──────────────────────────────────────────────────────────────

/**
 * Dispatch a job for async processing.
 *
 * On Vercel, this runs the handler inline (non-blocking via Promise).
 * The caller does NOT await the result — fire-and-forget pattern.
 * Errors are caught and logged, never propagated to the caller.
 */
export function dispatchAsync<T>(
  jobName: string,
  handler: (data: T) => Promise<void>,
  data: T,
): void {
  // Fire-and-forget: run in the background of this request
  // On Vercel, this continues until the function times out or completes
  void handler(data).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Dispatcher] Job "${jobName}" failed: ${message}`);
  });
}

/**
 * Dispatch a job and wait for completion.
 * Use when the result matters for the response.
 */
export async function dispatchAndWait<T>(
  jobName: string,
  handler: (data: T) => Promise<void>,
  data: T,
): Promise<void> {
  try {
    await handler(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Dispatcher] Job "${jobName}" failed: ${message}`);
    throw error;
  }
}
