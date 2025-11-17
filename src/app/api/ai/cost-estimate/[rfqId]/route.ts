import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs, rfqParts } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { withRateLimit } from "@/lib/api/middleware";

/**
 * GET /api/ai/cost-estimate/[rfqId] — Run or retrieve cost estimation.
 */
export const GET = withRateLimit(
  withAuth(
    async (
      _request,
      { session, params },
    ) => {
      if (!["super_admin", "admin", "qnpd_engineer"].includes(session.user.role)) {
        return NextResponse.json(
          { success: false, error: "Forbidden" },
          { status: 403 },
        );
      }

      const rfqId = params["rfqId"]!;

      try {
        // Fetch RFQ data to build CostEstimatorInput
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

        const { estimateCost } = await import("@/lib/ai/modules/cost-estimator");
        const result = await estimateCost(
          {
            rfqId,
            subject: rfq.subject,
            parts: partsRows.map((p) => ({
              partName: p.partName,
              material: p.material ?? undefined,
              materialGrade: p.materialGrade ?? undefined,
              quantity: p.quantity,
              processType: p.processType ?? undefined,
              heatTreatment: p.heatTreatment ?? undefined,
              testingRequirements: p.testingRequirements ?? undefined,
              dimensions:
                p.length !== null || p.width !== null || p.height !== null || p.weight !== null
                  ? {
                      length: p.length !== null ? Number(p.length) : undefined,
                      width: p.width !== null ? Number(p.width) : undefined,
                      height: p.height !== null ? Number(p.height) : undefined,
                      weight: p.weight !== null ? Number(p.weight) : undefined,
                    }
                  : undefined,
            })),
            createdBy: session.user.id,
          },
          session.user.id,
        );

        // Persist cost estimate results to RFQ parsedData
        try {
          const [rfqRow] = await db.select({ parsedData: rfqs.parsedData }).from(rfqs).where(eq(rfqs.id, rfqId)).limit(1);
          const existingParsed = (rfqRow?.parsedData as Record<string, unknown>) ?? {};
          await db
            .update(rfqs)
            .set({
              parsedData: { ...existingParsed, costEstimate: result },
              updatedAt: new Date(),
            })
            .where(eq(rfqs.id, rfqId));
        } catch {
          // Persistence is best-effort
        }

        return NextResponse.json({ success: true, data: result });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`[AI:CostEstimate] Failed for RFQ ${rfqId}: ${message}`);
        return NextResponse.json(
          { success: false, error: "Cost estimation failed" },
          { status: 500 },
        );
      }
    },
  ),
);
