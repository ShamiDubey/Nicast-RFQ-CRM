import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs, rfqParts, clients } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { withRateLimit } from "@/lib/api/middleware";

/**
 * GET /api/ai/feasibility/[rfqId] — Run or retrieve feasibility prediction.
 */
export const GET = withRateLimit(
  withAuth(
    async (
      _request,
      { session, params },
    ) => {
      if (!["super_admin", "admin", "marketing_lead", "marketing_member", "qnpd_engineer"].includes(session.user.role)) {
        return NextResponse.json(
          { success: false, error: "Forbidden" },
          { status: 403 },
        );
      }

      const rfqId = params["rfqId"]!;

      try {
        // Fetch RFQ data to build FeasibilityInput
        const [rfqRows, partsRows] = await Promise.all([
          db.select().from(rfqs).where(eq(rfqs.id, rfqId)).limit(1),
          db.select().from(rfqParts).where(eq(rfqParts.rfqId, rfqId)),
        ]);

        const rfq = rfqRows[0];
        if (!rfq) {
          return NextResponse.json(
            { success: false, error: "RFQ not found" },
            { status: 404 },
          );
        }

        // Fetch client tier
        const clientRows = await db
          .select({ tier: clients.tier })
          .from(clients)
          .where(eq(clients.id, rfq.clientId))
          .limit(1);

        const { predictFeasibility } = await import("@/lib/ai/modules/feasibility-predictor");
        const result = await predictFeasibility(
          {
            rfqId,
            subject: rfq.subject,
            description: rfq.description ?? undefined,
            parts: partsRows.map((p) => ({
              partName: p.partName,
              material: p.material ?? undefined,
              materialGrade: p.materialGrade ?? undefined,
              quantity: p.quantity,
              processType: p.processType ?? undefined,
              tolerance: p.tolerance ?? undefined,
              heatTreatment: p.heatTreatment ?? undefined,
              testingRequirements: p.testingRequirements ?? undefined,
            })),
            clientTier: clientRows[0]?.tier ?? undefined,
            totalParts: partsRows.length,
          },
          session.user.id,
        );

        // Persist feasibility results to RFQ parsedData
        try {
          const existingParsed = (rfq.parsedData as Record<string, unknown>) ?? {};
          await db
            .update(rfqs)
            .set({
              parsedData: { ...existingParsed, feasibility: result },
              updatedAt: new Date(),
            })
            .where(eq(rfqs.id, rfqId));
        } catch {
          // Persistence is best-effort
        }

        return NextResponse.json({ success: true, data: result });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[AI:Feasibility] Failed for RFQ ${rfqId}: ${message}`);
        return NextResponse.json(
          { success: false, error: "Feasibility prediction failed" },
          { status: 500 },
        );
      }
    },
  ),
);
