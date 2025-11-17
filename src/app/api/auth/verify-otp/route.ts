import { NextResponse } from "next/server";
import { verifyOTP } from "@/lib/auth/otp";
import { checkRateLimit, userRateLimit } from "@/lib/api/rate-limit";
import { z } from "zod";

const schema = z.object({
  email: z.string().email(),
  code: z.string().length(6),
  type: z.enum(["password_reset", "invite"]),
});

/**
 * POST /api/auth/verify-otp — Verify an OTP code.
 * Rate-limited to prevent brute-force attacks on 6-digit codes.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    // Rate limit: 5 attempts per minute per IP
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      "anonymous";
    const rateResult = await checkRateLimit(`otp:${ip}`, userRateLimit);
    if (!rateResult.success) {
      return NextResponse.json(
        { success: false, error: "Too many attempts. Please wait and try again." },
        { status: 429 },
      );
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: "Email, 6-digit code, and type required" },
        { status: 400 },
      );
    }

    const result = await verifyOTP(
      parsed.data.email,
      parsed.data.code,
      parsed.data.type,
    );

    if (!result.valid) {
      return NextResponse.json(
        { success: false, error: result.error },
        { status: 400 },
      );
    }

    return NextResponse.json({
      success: true,
      data: { verified: true, metadata: result.metadata },
    });
  } catch (error) {
    console.error("[VerifyOTP]", error);
    return NextResponse.json(
      { success: false, error: "Verification failed" },
      { status: 500 },
    );
  }
}
