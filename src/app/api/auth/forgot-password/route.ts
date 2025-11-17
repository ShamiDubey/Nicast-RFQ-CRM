import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { sendPasswordResetOTP } from "@/lib/auth/otp";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
});

/**
 * POST /api/auth/forgot-password — Send password reset OTP.
 * Always returns success (even if email doesn't exist) to prevent enumeration.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Valid email required" },
        { status: 400 },
      );
    }

    const email = parsed.data.email.toLowerCase().trim();

    // Check if user exists (but don't reveal this to the client)
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (userRows.length > 0) {
      // User exists — send OTP
      await sendPasswordResetOTP(email);
    }

    // Always return success to prevent email enumeration
    return NextResponse.json({
      success: true,
      message: "If an account exists with this email, a reset code has been sent.",
    });
  } catch (error) {
    console.error("[ForgotPassword]", error);
    return NextResponse.json(
      { success: false, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
