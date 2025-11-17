import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { sendInviteOTP } from "@/lib/auth/otp";
import { z } from "zod";
import crypto from "crypto";

const schema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(100),
  role: z.enum([
    "admin",
    "marketing_lead",
    "marketing_member",
    "qnpd_engineer",
    "viewer",
  ]),
});

/**
 * POST /api/auth/invite — Admin invites a new user.
 * Creates the user account with a temp password, sends OTP invite email.
 */
export const POST = withAuth(
  async (request, { session }) => {
    // Only admin/super_admin can invite
    if (!["super_admin", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, error: "Only administrators can invite users" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { email, name, role } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { success: false, error: "A user with this email already exists" },
        { status: 409 },
      );
    }

    // Create user with temporary random password (they'll set their own via OTP)
    const tempPassword = crypto.randomBytes(16).toString("hex");
    const passwordHash = await bcrypt.hash(tempPassword, 12);

    await db.insert(users).values({
      email: normalizedEmail,
      name,
      passwordHash,
      role,
      isActive: true,
    });

    // Send invite OTP email
    const inviteResult = await sendInviteOTP(
      normalizedEmail,
      session.user.name,
      role,
      name,
    );

    if (!inviteResult.success) {
      return NextResponse.json(
        { success: false, error: inviteResult.error ?? "Failed to send invite email" },
        { status: 500 },
      );
    }

    return NextResponse.json({
      success: true,
      message: `Invite sent to ${normalizedEmail}`,
      data: { email: normalizedEmail, name, role },
    });
  },
);
