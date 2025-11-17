import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rfqs, clients, users } from "@/lib/db/schema";
import { eq, and, desc, ilike, gte, lte, or, type SQL } from "drizzle-orm";
import { withAuth, withRateLimit } from "@/lib/api/middleware";
import { apiError } from "@/lib/api/response";
import * as XLSX from "xlsx";

// ── Types ───────────────────────────────────────────────────────────────────

type RfqStatus =
  | "email_received"
  | "parsing"
  | "pending_client_input"
  | "marketing_review"
  | "qnpd_quotation"
  | "admin_review"
  | "changes_requested"
  | "completed"
  | "rejected"
  | "on_hold";

type RfqPriority = "low" | "medium" | "high" | "critical";

const VALID_STATUSES: readonly string[] = [
  "email_received", "parsing", "pending_client_input", "marketing_review",
  "qnpd_quotation", "admin_review", "changes_requested", "completed",
  "rejected", "on_hold",
];

const VALID_PRIORITIES: readonly string[] = ["low", "medium", "high", "critical"];

// ── GET /api/rfqs/export — Export RFQ list to Excel ─────────────────────────

export const GET = withRateLimit(
  withAuth(
    async (req, { session }) => {
      const url = new URL(req.url);

      // Parse optional filter params
      const status = url.searchParams.get("status") ?? undefined;
      const clientId = url.searchParams.get("clientId") ?? undefined;
      const assignee = url.searchParams.get("assignee") ?? undefined;
      const priority = url.searchParams.get("priority") ?? undefined;
      const dateFrom = url.searchParams.get("dateFrom") ?? undefined;
      const dateTo = url.searchParams.get("dateTo") ?? undefined;
      const search = url.searchParams.get("search") ?? undefined;

      // Validate enum values
      if (status && !VALID_STATUSES.includes(status)) {
        return apiError(`Invalid status: ${status}`, 400);
      }
      if (priority && !VALID_PRIORITIES.includes(priority)) {
        return apiError(`Invalid priority: ${priority}`, 400);
      }

      // Build WHERE conditions
      const conditions: SQL[] = [];

      if (status) {
        conditions.push(eq(rfqs.status, status as RfqStatus));
      }
      if (clientId) {
        conditions.push(eq(rfqs.clientId, clientId));
      }
      if (assignee) {
        conditions.push(eq(rfqs.assignedTo, assignee));
      }
      if (priority) {
        conditions.push(eq(rfqs.priority, priority as RfqPriority));
      }
      if (dateFrom) {
        conditions.push(gte(rfqs.createdAt, new Date(dateFrom)));
      }
      if (dateTo) {
        conditions.push(lte(rfqs.createdAt, new Date(dateTo)));
      }
      if (search) {
        const searchCondition = or(
          ilike(rfqs.subject, `%${search}%`),
          ilike(rfqs.rfqNumber, `%${search}%`),
          ilike(rfqs.description, `%${search}%`),
        );
        if (searchCondition) {
          conditions.push(searchCondition);
        }
      }

      // Restrict viewers to their own RFQs
      if (session.user.role === "viewer") {
        conditions.push(eq(rfqs.assignedTo, session.user.id));
      }

      const whereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      // Fetch all matching RFQs (no pagination for export)
      const rfqRows = await db
        .select({
          rfqNumber: rfqs.rfqNumber,
          subject: rfqs.subject,
          status: rfqs.status,
          priority: rfqs.priority,
          clientName: clients.companyName,
          assigneeName: users.name,
          totalParts: rfqs.totalParts,
          estimatedValue: rfqs.estimatedValue,
          finalQuotedValue: rfqs.finalQuotedValue,
          slaDeadline: rfqs.slaDeadline,
          slaBreached: rfqs.slaBreached,
          createdAt: rfqs.createdAt,
          updatedAt: rfqs.updatedAt,
        })
        .from(rfqs)
        .leftJoin(clients, eq(rfqs.clientId, clients.id))
        .leftJoin(users, eq(rfqs.assignedTo, users.id))
        .where(whereClause)
        .orderBy(desc(rfqs.createdAt));

      if (rfqRows.length === 0) {
        return apiError("No RFQs match the given filters", 404);
      }

      // Transform rows into Excel-friendly format
      const excelData = rfqRows.map((row) => ({
        "RFQ Number": row.rfqNumber,
        Subject: row.subject,
        Status: row.status,
        Priority: row.priority,
        Client: row.clientName ?? "N/A",
        Assignee: row.assigneeName ?? "Unassigned",
        "Total Parts": row.totalParts ?? 0,
        "Estimated Value ($)": row.estimatedValue
          ? Number(row.estimatedValue)
          : "",
        "Final Quoted Value ($)": row.finalQuotedValue
          ? Number(row.finalQuotedValue)
          : "",
        "SLA Deadline": row.slaDeadline
          ? new Date(row.slaDeadline).toISOString()
          : "",
        "SLA Breached": row.slaBreached ? "Yes" : "No",
        "Created At": row.createdAt
          ? new Date(row.createdAt).toISOString()
          : "",
        "Updated At": row.updatedAt
          ? new Date(row.updatedAt).toISOString()
          : "",
      }));

      // Generate Excel workbook
      const worksheet = XLSX.utils.json_to_sheet(excelData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "RFQs");

      // Set column widths for readability
      const colWidths = [
        { wch: 18 }, // RFQ Number
        { wch: 40 }, // Subject
        { wch: 18 }, // Status
        { wch: 10 }, // Priority
        { wch: 25 }, // Client
        { wch: 20 }, // Assignee
        { wch: 12 }, // Total Parts
        { wch: 18 }, // Estimated Value
        { wch: 20 }, // Final Quoted Value
        { wch: 22 }, // SLA Deadline
        { wch: 12 }, // SLA Breached
        { wch: 22 }, // Created At
        { wch: 22 }, // Updated At
      ];
      worksheet["!cols"] = colWidths;

      // Write to buffer
      const buffer = XLSX.write(workbook, {
        type: "buffer",
        bookType: "xlsx",
      });

      // Return as downloadable file
      const now = new Date().toISOString().slice(0, 10);
      const filename = `Nicast_RFQ_Export_${now}.xlsx`;

      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store",
        },
      });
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
