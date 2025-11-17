/**
 * Notification processing job — runs inline or via dispatchAsync.
 * Replaces the BullMQ notification worker.
 */

import type { NotificationJobData } from "@/lib/queue/dispatcher";
import {
  notifyNewRFQ,
  notifyAssignment,
  notifyReminder,
  notifyEscalation,
  notifyDecision,
  notifyCompletion,
  notifyAIFlag,
  type ReminderType,
  type DecisionType,
  type AIFlagType,
} from "@/lib/notifications/notification-service";

export async function processNotificationJob(
  data: NotificationJobData,
): Promise<void> {
  const { type, rfqId } = data;

  console.info(
    `[Notification] Processing ${type} for RFQ ${rfqId}`,
  );

  try {
    switch (type) {
      case "new_rfq": {
        await notifyNewRFQ(rfqId);
        break;
      }

      case "assignment": {
        const { userId, stage } = data;
        if (!userId || !stage) {
          throw new Error("Assignment notification requires userId and stage");
        }
        await notifyAssignment(rfqId, userId, stage);
        break;
      }

      case "reminder": {
        const { reminderType } = data;
        if (!reminderType) {
          throw new Error("Reminder notification requires reminderType");
        }
        await notifyReminder(rfqId, reminderType as ReminderType);
        break;
      }

      case "escalation": {
        await notifyEscalation(rfqId);
        break;
      }

      case "decision": {
        const { decision } = data;
        if (!decision) {
          throw new Error("Decision notification requires decision type");
        }
        await notifyDecision(rfqId, decision as DecisionType);
        break;
      }

      case "completion": {
        await notifyCompletion(rfqId);
        break;
      }

      case "ai_flag": {
        const { flagType, details } = data;
        if (!flagType || !details) {
          throw new Error("AI flag notification requires flagType and details");
        }
        await notifyAIFlag(rfqId, flagType as AIFlagType, details);
        break;
      }

      default: {
        const _exhaustive: never = type;
        throw new Error(`Unknown notification type: ${_exhaustive}`);
      }
    }

    console.info(`[Notification] ${type} sent for RFQ ${rfqId}`);
  } catch (error) {
    const errorMessage =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[Notification] Failed ${type} for RFQ ${rfqId}: ${errorMessage}`,
    );
    // Don't rethrow — notifications should never crash the caller
  }
}
