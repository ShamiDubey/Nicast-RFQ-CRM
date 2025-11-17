import { db } from "@/lib/db";
import {
  rfqs,
  rfqParts,
  rfqAttachments,
  rfqTimeline,
  rfqCosts,
  rfqDecisions,
  clients,
  users,
} from "@/lib/db/schema";
import { eq, desc } from "drizzle-orm";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";

// ── GET /api/rfqs/[id] — Full RFQ with all related data ─────────────────────

export const GET = withRateLimit(
  withAuth(async (_req, { params, session }) => {
    const id = params.id as string;

    // Fetch RFQ with client and assignee info
    const [rfqRow] = await db
      .select({
        id: rfqs.id,
        rfqNumber: rfqs.rfqNumber,
        subject: rfqs.subject,
        description: rfqs.description,
        status: rfqs.status,
        priority: rfqs.priority,
        clientId: rfqs.clientId,
        clientName: clients.companyName,
        clientEmail: clients.contactEmail,
        assignedTo: rfqs.assignedTo,
        assigneeName: users.name,
        createdBy: rfqs.createdBy,
        sourceEmailId: rfqs.sourceEmailId,
        sourceEmailFrom: rfqs.sourceEmailFrom,
        sourceEmailDate: rfqs.sourceEmailDate,
        parsedData: rfqs.parsedData,
        aiConfidenceScore: rfqs.aiConfidenceScore,
        totalParts: rfqs.totalParts,
        estimatedValue: rfqs.estimatedValue,
        finalQuotedValue: rfqs.finalQuotedValue,
        slaDeadline: rfqs.slaDeadline,
        slaBreached: rfqs.slaBreached,
        completedAt: rfqs.completedAt,
        rejectedAt: rfqs.rejectedAt,
        rejectionReason: rfqs.rejectionReason,
        tags: rfqs.tags,
        metadata: rfqs.metadata,
        createdAt: rfqs.createdAt,
        updatedAt: rfqs.updatedAt,
      })
      .from(rfqs)
      .leftJoin(clients, eq(rfqs.clientId, clients.id))
      .leftJoin(users, eq(rfqs.assignedTo, users.id))
      .where(eq(rfqs.id, id))
      .limit(1);

    if (!rfqRow) {
      return apiError("RFQ not found", 404);
    }

    // Restrict visibility by role per PRD
    const isOwnerOrAssignee =
      rfqRow.assignedTo === session.user.id || rfqRow.createdBy === session.user.id;
    const isUnassignedQnpd =
      session.user.role === "qnpd_engineer" &&
      !rfqRow.assignedTo &&
      (rfqRow.status === "qnpd_quotation" || rfqRow.status === "changes_requested");

    if (
      ["viewer", "marketing_member", "qnpd_engineer"].includes(session.user.role) &&
      !isOwnerOrAssignee &&
      !isUnassignedQnpd
    ) {
      return apiError("Forbidden: You do not have access to this RFQ", 403);
    }

    // Fetch all related data in parallel
    const [parts, attachments, timeline, costs, decisions] = await Promise.all([
      db
        .select()
        .from(rfqParts)
        .where(eq(rfqParts.rfqId, id))
        .orderBy(rfqParts.sortOrder),
      db
        .select()
        .from(rfqAttachments)
        .where(eq(rfqAttachments.rfqId, id))
        .orderBy(desc(rfqAttachments.createdAt)),
      db
        .select()
        .from(rfqTimeline)
        .where(eq(rfqTimeline.rfqId, id))
        .orderBy(desc(rfqTimeline.createdAt))
        .limit(50),
      db
        .select()
        .from(rfqCosts)
        .where(eq(rfqCosts.rfqId, id))
        .orderBy(desc(rfqCosts.version)),
      db
        .select()
        .from(rfqDecisions)
        .where(eq(rfqDecisions.rfqId, id))
        .orderBy(desc(rfqDecisions.createdAt)),
    ]);

    const result = {
      ...rfqRow,
      parts,
      attachments,
      timeline,
      costs,
      decisions,
    };

    return apiSuccess(result);
  }),
);
