import { db } from "@/lib/db";
import { rfqs, rfqDecisions, rfqTimeline } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { createDecisionSchema } from "@/lib/validations/rfq";
import { canTransition, getValidTransitions } from "@/lib/rfq/status-machine";
import { dispatchAsync } from "@/lib/queue/dispatcher";
import { processNotificationJob } from "@/lib/jobs/send-notification";
import type { RfqStatus, UserRole } from "@/lib/db/types";

// ── Outcome → target status mapping ─────────────────────────────────────────

const OUTCOME_STATUS_MAP: Record<string, RfqStatus> = {
  approved: "completed",
  rejected: "rejected",
  changes_requested: "changes_requested",
  escalated: "admin_review",
};

// Roles that can submit each decision outcome
const OUTCOME_ALLOWED_ROLES: Record<string, readonly UserRole[]> = {
  approved: ["super_admin", "admin"],
  rejected: ["super_admin", "admin", "marketing_lead"],
  changes_requested: ["super_admin", "admin"],
  escalated: ["super_admin", "admin", "marketing_lead", "qnpd_engineer"],
};

// ── POST /api/rfqs/[id]/decisions — Submit decision ─────────────────────────

export const POST = withRateLimit(
  withAuth(
    async (req, { params, session }) => {
      const id = params.id as string;

      const { data, error } = await withValidation(
        req,
        createDecisionSchema,
      );
      if (error) return error;

      const userRole = session.user.role as UserRole;

      // Check if this role can submit this decision outcome
      const allowedRoles = OUTCOME_ALLOWED_ROLES[data.outcome];
      if (allowedRoles && !allowedRoles.includes(userRole)) {
        return apiError(
          `Role '${userRole}' cannot submit '${data.outcome}' decisions`,
          403,
        );
      }

      // Verify RFQ exists
      const [rfq] = await db
        .select({
          id: rfqs.id,
          rfqNumber: rfqs.rfqNumber,
          status: rfqs.status,
        })
        .from(rfqs)
        .where(eq(rfqs.id, id))
        .limit(1);

      if (!rfq) {
        return apiError("RFQ not found", 404);
      }

      // Validate transition against the status machine
      const currentStatus = rfq.status as RfqStatus;
      const targetStatus = OUTCOME_STATUS_MAP[data.outcome];

      if (targetStatus && !canTransition(currentStatus, targetStatus, userRole)) {
        const validNext = getValidTransitions(currentStatus, userRole);
        return apiError(
          `Cannot '${data.outcome}': transition from '${currentStatus}' to '${targetStatus}' ` +
            `is not allowed for role '${userRole}'. ` +
            `Valid transitions: ${validNext.length > 0 ? validNext.join(", ") : "none"}`,
          422,
        );
      }

      // Insert decision
      const [decision] = await db
        .insert(rfqDecisions)
        .values({
          rfqId: id,
          outcome: data.outcome,
          reason: data.reason,
          comments: data.comments,
          decidedBy: session.user.id,
          costSheetId: data.costSheetId,
          aiRecommendation: data.aiRecommendation,
          aiConfidenceScore: data.aiConfidenceScore,
          aiReasoningData: data.aiReasoningData,
          agreedWithAi: data.agreedWithAi,
          metadata: data.metadata,
        })
        .returning();

      // Update RFQ status if decision implies a transition
      if (targetStatus) {
        const updatePayload: Record<string, unknown> = {
          status: targetStatus,
          updatedAt: new Date(),
        };

        if (targetStatus === "completed") {
          updatePayload.completedAt = new Date();
        }
        if (targetStatus === "rejected") {
          updatePayload.rejectedAt = new Date();
          updatePayload.rejectionReason = data.reason;
        }

        await db.update(rfqs).set(updatePayload).where(eq(rfqs.id, id));
      }

      // Write to timeline
      await db.insert(rfqTimeline).values({
        rfqId: id,
        eventType: "decision_made",
        title: `Decision: ${data.outcome}`,
        description: `${session.user.name} decided '${data.outcome}': ${data.reason}`,
        actorId: session.user.id,
        actorName: session.user.name,
        fromStatus: currentStatus,
        toStatus: targetStatus ?? null,
        metadata: {
          decisionId: decision!.id,
          outcome: data.outcome,
          reason: data.reason,
          agreedWithAi: data.agreedWithAi,
        },
      });

      // Dispatch notification asynchronously
      const notifDecision = data.outcome === "escalated" ? "changes_requested" : data.outcome;
      dispatchAsync("notify-decision", processNotificationJob, {
        type: "decision",
        rfqId: id,
        decision: notifDecision as "approved" | "rejected" | "changes_requested",
      });

      return apiSuccess(decision, 201);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "qnpd_engineer",
    ],
  ),
);
