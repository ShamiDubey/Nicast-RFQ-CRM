import { db } from "@/lib/db";
import {
  rfqs,
  rfqParts,
  rfqTimeline,
  clients,
  users,
} from "@/lib/db/schema";
import { eq, and, or, desc, ilike, gte, lte, count, isNull } from "drizzle-orm";
import { generateRFQNumber } from "@/lib/rfq/numbering";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import {
  apiSuccess,
  apiPaginated,
  buildPaginationMeta,
} from "@/lib/api/response";
import { rfqListQuerySchema, createRfqSchema } from "@/lib/validations/rfq";

// ── GET /api/rfqs — List RFQs with filters ──────────────────────────────────

export const GET = withRateLimit(
  withAuth(async (req, { session }) => {
    const url = new URL(req.url);
    const rawParams = Object.fromEntries(url.searchParams.entries());

    const parsed = rfqListQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      const messages = parsed.error.errors.map(
        (e) => `${e.path.join(".")}: ${e.message}`,
      );
      return (await import("@/lib/api/response")).apiError(
        `Invalid query: ${messages.join("; ")}`,
        400,
      );
    }

    const {
      status,
      clientId,
      assignee,
      priority,
      dateFrom,
      dateTo,
      search,
      page,
      limit,
    } = parsed.data;

    // Build WHERE conditions
    const conditions = [];

    if (status) {
      conditions.push(eq(rfqs.status, status));
    }
    if (clientId) {
      conditions.push(eq(rfqs.clientId, clientId));
    }
    if (assignee) {
      conditions.push(eq(rfqs.assignedTo, assignee));
    }
    if (priority) {
      conditions.push(eq(rfqs.priority, priority));
    }
    if (dateFrom) {
      conditions.push(gte(rfqs.createdAt, new Date(dateFrom)));
    }
    if (dateTo) {
      conditions.push(lte(rfqs.createdAt, new Date(dateTo)));
    }
    if (search) {
      conditions.push(
        or(
          ilike(rfqs.subject, `%${search}%`),
          ilike(rfqs.rfqNumber, `%${search}%`),
          ilike(rfqs.description, `%${search}%`),
        ),
      );
    }

    // Restrict visibility by role per PRD:
    // - viewer: only assigned RFQs
    // - marketing_member: only assigned/created RFQs
    // - qnpd_engineer: assigned/created RFQs + unassigned RFQs in qnpd_quotation
    // - marketing_lead, admin, super_admin: all RFQs
    if (session.user.role === "viewer" || session.user.role === "marketing_member") {
      conditions.push(
        or(
          eq(rfqs.assignedTo, session.user.id),
          eq(rfqs.createdBy, session.user.id),
        ),
      );
    } else if (session.user.role === "qnpd_engineer") {
      // QNPD sees their assigned RFQs + unassigned ones in qnpd_quotation/changes_requested
      conditions.push(
        or(
          eq(rfqs.assignedTo, session.user.id),
          eq(rfqs.createdBy, session.user.id),
          and(
            or(eq(rfqs.status, "qnpd_quotation"), eq(rfqs.status, "changes_requested")),
            isNull(rfqs.assignedTo),
          ),
        ),
      );
    }

    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const offset = (page - 1) * limit;

    // Execute count and data queries in parallel
    const [totalResult, rfqRows] = await Promise.all([
      db.select({ value: count() }).from(rfqs).where(whereClause),
      db
        .select({
          id: rfqs.id,
          rfqNumber: rfqs.rfqNumber,
          subject: rfqs.subject,
          status: rfqs.status,
          priority: rfqs.priority,
          clientId: rfqs.clientId,
          clientName: clients.companyName,
          assignedTo: rfqs.assignedTo,
          assigneeName: users.name,
          totalParts: rfqs.totalParts,
          estimatedValue: rfqs.estimatedValue,
          finalQuotedValue: rfqs.finalQuotedValue,
          slaDeadline: rfqs.slaDeadline,
          slaBreached: rfqs.slaBreached,
          aiConfidenceScore: rfqs.aiConfidenceScore,
          tags: rfqs.tags,
          createdAt: rfqs.createdAt,
          updatedAt: rfqs.updatedAt,
        })
        .from(rfqs)
        .leftJoin(clients, eq(rfqs.clientId, clients.id))
        .leftJoin(users, eq(rfqs.assignedTo, users.id))
        .where(whereClause)
        .orderBy(desc(rfqs.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    const total = totalResult[0]?.value ?? 0;
    const meta = buildPaginationMeta(total, page, limit);

    return apiPaginated(rfqRows, meta);
  }),
);

// ── POST /api/rfqs — Create RFQ manually ────────────────────────────────────

export const POST = withRateLimit(
  withAuth(
    async (req, { session }) => {
      const { data, error } = await withValidation(req, createRfqSchema);
      if (error) return error;

      // Generate RFQ number: NCPT-YY-DD-MM-NNN (client format)
      const rfqNumber = await generateRFQNumber();

      // Insert RFQ
      const [newRfq] = await db
        .insert(rfqs)
        .values({
          rfqNumber,
          subject: data.subject,
          description: data.description,
          clientId: data.clientId,
          priority: data.priority,
          assignedTo: data.assignedTo,
          createdBy: session.user.id,
          status: "email_received",
          slaDeadline: data.slaDeadline
            ? new Date(data.slaDeadline)
            : undefined,
          tags: data.tags,
          metadata: data.metadata,
          totalParts: data.parts?.length ?? 0,
        })
        .returning();

      // Insert parts if provided
      if (data.parts && data.parts.length > 0) {
        await db.insert(rfqParts).values(
          data.parts.map((part, index) => ({
            rfqId: newRfq!.id,
            partNumber: part.partNumber,
            partName: part.partName,
            description: part.description,
            material: part.material,
            materialGrade: part.materialGrade,
            finish: part.finish,
            tolerance: part.tolerance,
            drawingNumber: part.drawingNumber,
            length: part.length,
            width: part.width,
            height: part.height,
            weight: part.weight,
            dimensionUnit: part.dimensionUnit,
            weightUnit: part.weightUnit,
            quantity: part.quantity,
            processType: part.processType,
            heatTreatment: part.heatTreatment,
            testingRequirements: part.testingRequirements,
            sortOrder: part.sortOrder ?? index,
          })),
        );
      }

      // Write to timeline
      await db.insert(rfqTimeline).values({
        rfqId: newRfq!.id,
        eventType: "created",
        title: "RFQ Created",
        description: `RFQ ${rfqNumber} created manually by ${session.user.name}`,
        actorId: session.user.id,
        actorName: session.user.name,
        toStatus: "email_received",
        metadata: {
          source: "manual",
          partsCount: data.parts?.length ?? 0,
        },
      });

      return apiSuccess(newRfq, 201);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
  ),
);
