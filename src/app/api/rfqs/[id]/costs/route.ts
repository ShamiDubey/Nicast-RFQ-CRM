import { db } from "@/lib/db";
import { rfqs, rfqCosts, rfqTimeline } from "@/lib/db/schema";
import { eq, max } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { createCostSheetSchema } from "@/lib/validations/rfq";

// ── POST /api/rfqs/[id]/costs — Submit cost sheet (new version) ─────────────

export const POST = withRateLimit(
  withAuth(
    async (req, { params, session }) => {
      const id = params.id as string;

      const { data, error } = await withValidation(
        req,
        createCostSheetSchema,
      );
      if (error) return error;

      // Verify RFQ exists
      const [rfq] = await db
        .select({
          id: rfqs.id,
          rfqNumber: rfqs.rfqNumber,
          status: rfqs.status,
          assignedTo: rfqs.assignedTo,
        })
        .from(rfqs)
        .where(eq(rfqs.id, id))
        .limit(1);

      if (!rfq) {
        return apiError("RFQ not found", 404);
      }

      // QNPD engineers can submit costs for RFQs assigned to them or unassigned in qnpd_quotation
      if (
        session.user.role === "qnpd_engineer" &&
        rfq.assignedTo !== session.user.id &&
        rfq.assignedTo !== null
      ) {
        return apiError("You can only submit cost sheets for RFQs assigned to you", 403);
      }

      // If QNPD picks up an unassigned RFQ, auto-assign it to them
      if (
        session.user.role === "qnpd_engineer" &&
        !rfq.assignedTo &&
        rfq.status === "qnpd_quotation"
      ) {
        await db
          .update(rfqs)
          .set({ assignedTo: session.user.id, updatedAt: new Date() })
          .where(eq(rfqs.id, id));
      }

      // Get current max version
      const [versionResult] = await db
        .select({ maxVersion: max(rfqCosts.version) })
        .from(rfqCosts)
        .where(eq(rfqCosts.rfqId, id));

      const nextVersion = (Number(versionResult?.maxVersion) || 0) + 1;
      const isRevision = nextVersion > 1;

      // Insert cost sheet
      const [costSheet] = await db
        .insert(rfqCosts)
        .values({
          rfqId: id,
          version: nextVersion,
          materialCost: data.materialCost,
          materialDescription: data.materialDescription,
          machiningCost: data.machiningCost,
          labourCost: data.labourCost,
          overheadCost: data.overheadCost,
          heatTreatmentCost: data.heatTreatmentCost,
          surfaceTreatmentCost: data.surfaceTreatmentCost,
          testingCost: data.testingCost,
          packagingCost: data.packagingCost,
          transportCost: data.transportCost,
          subtotal: data.subtotal,
          marginPercent: data.marginPercent,
          marginAmount: data.marginAmount,
          totalCost: data.totalCost,
          lineItems: data.lineItems,
          isAiGenerated: data.isAiGenerated,
          aiModel: data.aiModel,
          aiConfidence: data.aiConfidence,
          notes: data.notes,
          createdBy: session.user.id,
        })
        .returning();

      // Update RFQ estimated value
      await db
        .update(rfqs)
        .set({
          estimatedValue: data.totalCost,
          updatedAt: new Date(),
        })
        .where(eq(rfqs.id, id));

      // Write to timeline
      await db.insert(rfqTimeline).values({
        rfqId: id,
        eventType: isRevision ? "cost_sheet_revised" : "cost_sheet_created",
        title: isRevision
          ? `Cost sheet revised (v${nextVersion})`
          : "Cost sheet created",
        description: `${session.user.name} ${isRevision ? "revised" : "created"} cost sheet v${nextVersion}. Total: ${data.totalCost}`,
        actorId: session.user.id,
        actorName: session.user.name,
        metadata: {
          costSheetId: costSheet!.id,
          version: nextVersion,
          totalCost: data.totalCost,
          isAiGenerated: data.isAiGenerated,
        },
      });

      return apiSuccess(costSheet, 201);
    },
    [
      "super_admin",
      "admin",
      "qnpd_engineer",
    ],
  ),
);
