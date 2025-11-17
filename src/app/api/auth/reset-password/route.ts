import { NextResponse } from "next/server";
import { eq, and, gt, desc } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users, otpCodes } from "@/lib/db/schema";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  newPassword: z.string().min(8).max(100),
});

/**
 * POST /api/auth/reset-password — Reset password after OTP was verified.
 * The OTP was already marked as used in the verify-otp step.
 * Here we just confirm the code was recently verified (used within 10 min).
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Email, 6-digit code, and new password (8+ chars) required" },
        { status: 400 },
      );
    }

    const { email, code, newPassword } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // Check OTP was recently verified (isUsed=true means it was verified in step 2)
    const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
    const otpRows = await db
      .select({ id: otpCodes.id })
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.email, normalizedEmail),
          eq(otpCodes.code, code),
          eq(otpCodes.isUsed, true),
          gt(otpCodes.usedAt, tenMinAgo),
        ),
      )
      .orderBy(desc(otpCodes.createdAt))
      .limit(1);

    if (otpRows.length === 0) {
      return NextResponse.json(
        { success: false, error: "Code expired or not verified. Please start over." },
        { status: 400 },
      );
    }

    // Update password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    const updated = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.email, normalizedEmail))
      .returning({ id: users.id });

    if (updated.length === 0) {
      return NextResponse.json(
        { success: false, error: "Account not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("[ResetPassword]", error);
    return NextResponse.json(
      { success: false, error: "Password reset failed" },
      { status: 500 },
    );
  }
}
