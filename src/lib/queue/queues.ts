/**
 * Queue job data types.
 *
 * This module defines the job data interfaces used by the serverless
 * dispatcher (src/lib/queue/dispatcher.ts). The actual BullMQ queues
 * have been replaced with inline async processing for Vercel compatibility.
 *
 * Re-exports from dispatcher for backward compatibility.
 */

export {
  type EmailParseJobData,
  type SLAReminderJobData,
  type EmbeddingJobData,
  type NotificationJobData,
} from "./dispatcher";
