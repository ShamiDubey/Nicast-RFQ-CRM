import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { accessRequests } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { sendGenericEmail } from "@/lib/email/resend";
import { z } from "zod";

const schema = z.object({
  reason: z.string().min(1).max(500),
});

/**
 * POST /api/admin/access-requests/[id]/reject — Reject access request.
 */
export const POST = withAuth(
  async (request, { session, params }) => {
    if (!["super_admin", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, error: "Admin access required" },
        { status: 403 },
      );
    }

    const id = params["id"]!;
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Rejection reason is required" },
        { status: 400 },
      );
    }

    const reqRows = await db
      .select()
      .from(accessRequests)
      .where(eq(accessRequests.id, id))
      .limit(1);

    const req = reqRows[0];
    if (!req) {
      return NextResponse.json(
        { success: false, error: "Request not found" },
        { status: 404 },
      );
    }

    if (req.status !== "pending") {
      return NextResponse.json(
        { success: false, error: `Request already ${req.status}` },
        { status: 400 },
      );
    }

    await db
      .update(accessRequests)
      .set({
        status: "rejected",
        reviewedBy: session.user.id,
        reviewNote: parsed.data.reason,
        reviewedAt: new Date(),
      })
      .where(eq(accessRequests.id, id));

    // Notify the requester
    await sendGenericEmail(
      req.email,
      "Nicast CRM — Access Request Update",
      `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;background:#0a0a0f;padding:32px;border-radius:16px;">
        <div style="text-align:center;margin-bottom:24px;">
          <div style="display:inline-block;width:40px;height:40px;line-height:40px;border-radius:10px;background:#6366f1;color:#fff;font-weight:700;font-size:16px;">N</div>
          <h2 style="color:#f0f0f5;font-size:18px;margin:12px 0 0;">Access Request Update</h2>
        </div>
        <div style="background:#12121a;border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;">
          <p style="color:#a0a0b8;font-size:14px;margin:0 0 12px;">Hi ${req.name},</p>
          <p style="color:#a0a0b8;font-size:14px;margin:0 0 12px;">
            Your access request for Nicast CRM has been reviewed. Unfortunately, it was not approved at this time.
          </p>
          <p style="color:#a0a0b8;font-size:14px;margin:0 0 12px;">
            <strong style="color:#f0f0f5;">Reason:</strong> ${parsed.data.reason}
          </p>
          <p style="color:#a0a0b8;font-size:14px;margin:0;">
            If you believe this is an error, please contact your administrator directly.
          </p>
        </div>
        <p style="color:#3e3e50;font-size:11px;text-align:center;margin-top:16px;">Nicast CRM</p>
      </div>
      `,
    ).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Rejected ${req.name}'s request. Notification sent.`,
    });
  },
);
