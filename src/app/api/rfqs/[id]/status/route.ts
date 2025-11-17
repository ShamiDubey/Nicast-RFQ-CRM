import { db } from "@/lib/db";
import { rfqs, rfqTimeline, users } from "@/lib/db/schema";
import { eq, and, count } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { statusTransitionSchema } from "@/lib/validations/rfq";
import { canTransition, getValidTransitions } from "@/lib/rfq/status-machine";
import type { RfqStatus, UserRole } from "@/lib/db/types";

// ── PATCH /api/rfqs/[id]/status — Advance RFQ status ────────────────────────

export const PATCH = withRateLimit(
  withAuth(
    async (req, { params, session }) => {
      const id = params.id as string;

      const { data, error } = await withValidation(
        req,
        statusTransitionSchema,
      );
      if (error) return error;

      // Fetch current RFQ
      const [rfq] = await db
        .select({ id: rfqs.id, status: rfqs.status, rfqNumber: rfqs.rfqNumber })
        .from(rfqs)
        .where(eq(rfqs.id, id))
        .limit(1);

      if (!rfq) {
        return apiError("RFQ not found", 404);
      }

      const currentStatus = rfq.status as RfqStatus;
      const nextStatus = data.status as RfqStatus;
      const userRole = session.user.role as UserRole;

      // Validate transition
      if (!canTransition(currentStatus, nextStatus, userRole)) {
        const validNext = getValidTransitions(currentStatus, userRole);
        return apiError(
          `Invalid transition: '${currentStatus}' -> '${nextStatus}' is not allowed for role '${userRole}'. ` +
            `Valid transitions: ${validNext.length > 0 ? validNext.join(", ") : "none"}`,
          422,
        );
      }

      // Build update payload (immutable pattern)
      const updatePayload: Record<string, unknown> = {
        status: nextStatus,
        updatedAt: new Date(),
      };

      if (nextStatus === "completed") {
        updatePayload.completedAt = new Date();
      }
      if (nextStatus === "rejected") {
        updatePayload.rejectedAt = new Date();
        if (data.reason) {
          updatePayload.rejectionReason = data.reason;
        }
      }

      // Auto-assign to a QNPD engineer when moving to qnpd_quotation
      if (nextStatus === "qnpd_quotation") {
        try {
          // Find QNPD engineer with fewest active RFQs (simple load balancing)
          const qnpdEngineers = await db
            .select({ id: users.id, name: users.name })
            .from(users)
            .where(
              and(
                eq(users.role, "qnpd_engineer"),
                eq(users.isActive, true),
              ),
            );

          if (qnpdEngineers.length > 0) {
            // Pick engineer with fewest assigned qnpd_quotation RFQs
            let bestEngineer = qnpdEngineers[0]!;
            let minCount = Infinity;

            for (const eng of qnpdEngineers) {
              const [result] = await db
                .select({ value: count() })
                .from(rfqs)
                .where(
                  and(
                    eq(rfqs.assignedTo, eng.id),
                    eq(rfqs.status, "qnpd_quotation"),
                  ),
                );
              const c = Number(result?.value ?? 0);
              if (c < minCount) {
                minCount = c;
                bestEngineer = eng;
              }
            }

            updatePayload.assignedTo = bestEngineer.id;
          }
        } catch {
          // Auto-assign is best-effort; don't block the transition
        }
      }

      // Update RFQ status
      const [updatedRfq] = await db
        .update(rfqs)
        .set(updatePayload)
        .where(eq(rfqs.id, id))
        .returning();

      // Write to timeline
      await db.insert(rfqTimeline).values({
        rfqId: id,
        eventType: "status_changed",
        title: `Status changed to ${nextStatus}`,
        description:
          data.reason ??
          `Status changed from '${currentStatus}' to '${nextStatus}' by ${session.user.name}`,
        actorId: session.user.id,
        actorName: session.user.name,
        fromStatus: currentStatus,
        toStatus: nextStatus,
        metadata: {
          previousStatus: currentStatus,
          newStatus: nextStatus,
          reason: data.reason,
        },
      });

      return apiSuccess(updatedRfq);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
      "qnpd_engineer",
    ],
  ),
);
