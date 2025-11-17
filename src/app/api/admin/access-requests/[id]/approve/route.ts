import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { db } from "@/lib/db";
import { accessRequests, users } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { sendInviteOTP } from "@/lib/auth/otp";
import { z } from "zod";

const schema = z.object({
  role: z.enum([
    "admin",
    "marketing_lead",
    "marketing_member",
    "qnpd_engineer",
    "viewer",
  ]),
  note: z.string().max(500).optional(),
});

/**
 * POST /api/admin/access-requests/[id]/approve — Approve request + assign role.
 * Creates user account, sends OTP invite email.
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
        { success: false, error: "Role is required" },
        { status: 400 },
      );
    }

    // Get request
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

    // Check user doesn't already exist
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, req.email))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 },
      );
    }

    // Create user with temp password
    const tempPassword = crypto.randomBytes(16).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    await db.insert(users).values({
      email: req.email,
      name: req.name,
      passwordHash,
      role: parsed.data.role,
      department: req.department,
      phone: req.phone,
      isActive: true,
    });

    // Mark request as approved
    await db
      .update(accessRequests)
      .set({
        status: "approved",
        assignedRole: parsed.data.role,
        reviewedBy: session.user.id,
        reviewNote: parsed.data.note ?? null,
        reviewedAt: new Date(),
      })
      .where(eq(accessRequests.id, id));

    // Send invite OTP so user can set their password
    await sendInviteOTP(
      req.email,
      session.user.name,
      parsed.data.role,
      req.name,
    );

    return NextResponse.json({
      success: true,
      message: `Approved ${req.name} as ${parsed.data.role.replace(/_/g, " ")}. Invite email sent.`,
    });
  },
);
