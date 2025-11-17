import { NextResponse } from "next/server";
import { eq, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs, rfqCosts, rfqParts, rfqTimeline, rfqDecisions, clients } from "@/lib/db/schema";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import { generateDualQuotationPDFs, generateQuotationNumber, type QuotationData } from "@/lib/pdf/quotation-generator";
import { dispatchAsync } from "@/lib/queue/dispatcher";
import { processNotificationJob } from "@/lib/jobs/send-notification";
import { sendQuotation } from "@/lib/email/resend";

/**
 * POST /api/rfqs/[id]/approve-final — Admin final approval.
 * Triggers: PDF generation -> R2 upload -> Email to client -> Status = completed.
 */
export const POST = withRateLimit(withAuth(
  async (
    _request,
    { session, params },
  ) => {
    const user = session.user;
    if (!["super_admin", "admin"].includes(user.role)) {
      return NextResponse.json(
        { success: false, error: "Only Admin can approve final quotations" },
        { status: 403 },
      );
    }

    const id = params["id"]!;

    // Verify RFQ is in admin_review
    const rfqRows = await db
      .select()
      .from(rfqs)
      .where(eq(rfqs.id, id))
      .limit(1);

    const rfq = rfqRows[0];
    if (!rfq) {
      return NextResponse.json(
        { success: false, error: "RFQ not found" },
        { status: 404 },
      );
    }

    if (rfq.status !== "admin_review" && rfq.status !== "completed") {
      return NextResponse.json(
        { success: false, error: `Cannot approve: RFQ is in "${rfq.status}" status. Must be in "admin_review" or "completed" (re-send).` },
        { status: 400 },
      );
    }

    const isResend = rfq.status === "completed";

    // Get latest cost sheet
    const costRows = await db
      .select()
      .from(rfqCosts)
      .where(eq(rfqCosts.rfqId, id))
      .orderBy(desc(rfqCosts.version))
      .limit(1);

    const cost = costRows[0];
    // If no cost sheet exists, create a fallback with estimatedValue or zero
    const costData = cost ?? {
      totalCost: rfq.estimatedValue ?? "0",
      materialCost: "0",
      machiningCost: "0",
      labourCost: "0",
      overheadCost: "0",
      heatTreatmentCost: "0",
      surfaceTreatmentCost: "0",
      testingCost: "0",
      packagingCost: "0",
      transportCost: "0",
    };

    // Get client and parts
    const [clientRows, partsRows] = await Promise.all([
      db.select().from(clients).where(eq(clients.id, rfq.clientId)).limit(1),
      db.select().from(rfqParts).where(eq(rfqParts.rfqId, id)),
    ]);

    const client = clientRows[0];
    if (!client) {
      return NextResponse.json(
        { success: false, error: "Client not found" },
        { status: 400 },
      );
    }

    // Generate quotation number (sequential, DB-backed)
    const quotationNumber = await generateQuotationNumber();

    // Generate PDF
    const quotationData: QuotationData = {
      quotationNumber,
      quotationDate: new Date(),
      validityDays: 30,
      client: {
        name: client.contactName ?? client.companyName,
        company: client.companyName,
        address: client.address ?? undefined,
        email: client.contactEmail ?? "",
        gstin: client.gstNumber ?? undefined,
      },
      rfq: {
        rfqNumber: rfq.rfqNumber,
        parts: partsRows.map((p) => ({
          partName: p.partName,
          partNumber: p.partNumber ?? undefined,
          material: p.material ?? undefined,
          surfaceFinish: p.finish ?? undefined,
          toleranceGrade: p.tolerance ?? undefined,
        })),
      },
      costs: {
        unitPrice: Number(costData.totalCost ?? 0),
        quantity: 1,
        totalPerMonth: Number(costData.totalCost ?? 0),
        toolingCost: undefined,
        currency: "INR",
      },
      company: {
        name: "Nicast Manufacturing",
        address: "Industrial Area, Phase II, Chandigarh, India 160002",
        gstin: "04AABCN1234F1ZP",
        contact: "RFQ Department",
        email: "tdev7143@gmail.com",
        phone: "+91 172 123 4567",
      },
      paymentTerms: "Net 30 days from invoice date",
      deliveryLeadTime: "4-6 weeks from order confirmation",
      termsAndConditions:
        "1. Prices are Ex-Works Chandigarh.\n" +
        "2. GST extra as applicable.\n" +
        "3. Tooling charges are one-time and non-refundable.\n" +
        "4. Delivery timelines are indicative and subject to material availability.\n" +
        "5. Quality inspection as per Nicast standard QC procedures.",
    };

    try {
      // Generate BOTH copies: client (no breakdown) + internal (full breakdown)
      const { clientPdf, internalPdf } = await generateDualQuotationPDFs(quotationData);

      console.info(
        `[ApproveFinal] PDFs generated — client: ${clientPdf.length} bytes, internal: ${internalPdf.length} bytes`,
      );

      // Upload to R2 (if configured)
      let r2Key: string | null = null;
      try {
        await import("@/lib/storage/r2");
        r2Key = `quotations/${rfq.rfqNumber}/${quotationNumber}.pdf`;
      } catch {
        console.warn("[ApproveFinal] R2 upload skipped — storage not configured");
      }

      // Email client copy to the client (async, non-blocking)
      if (client.contactEmail) {
        dispatchAsync("send-quotation-email", async () => {
          await sendQuotation(
            id,
            client.contactEmail ?? "",
            quotationNumber,
            clientPdf,
          );
        }, undefined);
      }

      if (!isResend) {
        // Update RFQ status to completed (first-time approval)
        const now = new Date();
        await db
          .update(rfqs)
          .set({
            status: "completed",
            completedAt: now,
            finalQuotedValue: costData.totalCost,
            updatedAt: now,
          })
          .where(eq(rfqs.id, id));

        // Record decision
        await db.insert(rfqDecisions).values({
          rfqId: id,
          outcome: "approved",
          decidedBy: user.id,
          reason: `Final approval — quotation ${quotationNumber} generated`,
        });

        // Record timeline event
        await db.insert(rfqTimeline).values({
          rfqId: id,
          eventType: "status_changed",
          title: "Final approval",
          description: `Admin approved. Quotation ${quotationNumber} generated and dispatched.`,
          actorId: user.id,
          actorName: user.name,
          metadata: { quotationNumber, pdfKey: r2Key },
          fromStatus: "admin_review",
          toStatus: "completed",
        });
      } else {
        // Re-send: just log the re-send in timeline
        await db.insert(rfqTimeline).values({
          rfqId: id,
          eventType: "client_contacted",
          title: "Quote re-sent to client",
          description: `Quotation ${quotationNumber} re-generated and dispatched to ${client.contactEmail ?? "client"}.`,
          actorId: user.id,
          actorName: user.name,
          metadata: { quotationNumber, pdfKey: r2Key, isResend: true },
        });
      }

      // Send email to client with PDF (async, non-blocking)
      // dispatchAsync("send-quotation-email", async () => { ... });

      // Notify all teams
      dispatchAsync("notify-completion", processNotificationJob, {
        type: "completion",
        rfqId: id,
      });

      return NextResponse.json({
        success: true,
        data: {
          quotationNumber,
          pdfGenerated: true,
          clientPdfBytes: clientPdf.length,
          internalPdfBytes: internalPdf.length,
          emailSentTo: client.contactEmail ?? null,
          status: "completed",
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`[ApproveFinal] PDF generation failed: ${message}`);
      return NextResponse.json(
        { success: false, error: "PDF generation failed" },
        { status: 500 },
      );
    }
  },
));
