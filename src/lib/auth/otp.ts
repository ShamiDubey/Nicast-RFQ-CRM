/**
 * OTP generation, verification, and email sending.
 * Uses Gmail SMTP (Nodemailer) — zero cost.
 */

import { eq, and, gt, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { otpCodes } from "@/lib/db/schema";
import { sendGenericEmail } from "@/lib/email/resend";
import crypto from "crypto";

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = 10;
const OTP_RATE_LIMIT_SECONDS = 60; // min 60s between OTP sends to same email

/**
 * Generate a cryptographically secure 6-digit OTP.
 */
function generateOTP(): string {
  const num = crypto.randomInt(0, Math.pow(10, OTP_LENGTH));
  return num.toString().padStart(OTP_LENGTH, "0");
}

/**
 * Check if an OTP was recently sent to this email (rate limiting).
 */
async function wasRecentlySent(email: string): Promise<boolean> {
  const cutoff = new Date(Date.now() - OTP_RATE_LIMIT_SECONDS * 1000);
  const recent = await db
    .select({ id: otpCodes.id })
    .from(otpCodes)
    .where(
      and(
        eq(otpCodes.email, email.toLowerCase()),
        gt(otpCodes.createdAt, cutoff),
      ),
    )
    .limit(1);
  return recent.length > 0;
}

/**
 * Send a password reset OTP to the given email.
 */
export async function sendPasswordResetOTP(
  email: string,
): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email.toLowerCase().trim();

  // Rate limit
  if (await wasRecentlySent(normalizedEmail)) {
    return { success: false, error: "Please wait 60 seconds before requesting another code" };
  }

  const code = generateOTP();
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  // Store OTP
  await db.insert(otpCodes).values({
    email: normalizedEmail,
    code,
    type: "password_reset",
    expiresAt,
  });

  // Send email
  const html = buildOTPEmail({
    title: "Reset Your Password",
    subtitle: "You requested a password reset for your Nicast CRM account.",
    code,
    expiryMinutes: OTP_EXPIRY_MINUTES,
    footer: "If you didn't request this, you can safely ignore this email.",
  });

  const result = await sendGenericEmail(
    normalizedEmail,
    `${code} — Your Nicast CRM Password Reset Code`,
    html,
  );

  if (!result.success) {
    return { success: false, error: "Failed to send email. Please try again." };
  }

  return { success: true };
}

/**
 * Send an invite OTP to a new user.
 */
export async function sendInviteOTP(
  email: string,
  inviterName: string,
  role: string,
  userName: string,
): Promise<{ success: boolean; error?: string }> {
  const normalizedEmail = email.toLowerCase().trim();

  if (await wasRecentlySent(normalizedEmail)) {
    return { success: false, error: "Invite already sent recently. Wait 60 seconds." };
  }

  const code = generateOTP();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours for invites

  await db.insert(otpCodes).values({
    email: normalizedEmail,
    code,
    type: "invite",
    expiresAt,
    metadata: JSON.stringify({ role, userName }),
  });

  const roleDisplay = role.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const vercelUrl = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined;
  const appUrl = process.env.NEXTAUTH_URL ?? vercelUrl ?? "http://localhost:3001";

  const html = buildOTPEmail({
    title: "You're Invited to Nicast CRM",
    subtitle: `${inviterName} has invited you to join as <strong>${roleDisplay}</strong>.`,
    code,
    expiryMinutes: 1440, // 24 hours
    ctaUrl: `${appUrl}/accept-invite?email=${encodeURIComponent(normalizedEmail)}`,
    ctaText: "Accept Invite",
    footer: "This invite expires in 24 hours. Contact your administrator if you have questions.",
  });

  const result = await sendGenericEmail(
    normalizedEmail,
    `You're invited to Nicast CRM — Code: ${code}`,
    html,
  );

  if (!result.success) {
    return { success: false, error: "Failed to send invite email." };
  }

  return { success: true };
}

/**
 * Verify an OTP code.
 */
export async function verifyOTP(
  email: string,
  code: string,
  type: "password_reset" | "invite",
): Promise<{ valid: boolean; metadata?: string; error?: string }> {
  const normalizedEmail = email.toLowerCase().trim();

  const otpRows = await db
    .select()
    .from(otpCodes)
    .where(
      and(
        eq(otpCodes.email, normalizedEmail),
        eq(otpCodes.code, code),
        eq(otpCodes.type, type),
        eq(otpCodes.isUsed, false),
      ),
    )
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);

  const otp = otpRows[0];

  if (!otp) {
    return { valid: false, error: "Invalid code. Please check and try again." };
  }

  if (new Date() > otp.expiresAt) {
    return { valid: false, error: "Code has expired. Please request a new one." };
  }

  // Mark as used
  await db
    .update(otpCodes)
    .set({ isUsed: true, usedAt: new Date() })
    .where(eq(otpCodes.id, otp.id));

  return { valid: true, metadata: otp.metadata ?? undefined };
}

// ── Email Template ──────────────────────────────────────────────────────────

function buildOTPEmail(opts: {
  readonly title: string;
  readonly subtitle: string;
  readonly code: string;
  readonly expiryMinutes: number;
  readonly ctaUrl?: string;
  readonly ctaText?: string;
  readonly footer: string;
}): string {
  const expiryLabel =
    opts.expiryMinutes >= 60
      ? `${Math.round(opts.expiryMinutes / 60)} hours`
      : `${opts.expiryMinutes} minutes`;

  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#0a0a0f;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="max-width:480px;margin:0 auto;padding:40px 20px;">
    <!-- Header -->
    <div style="text-align:center;margin-bottom:32px;">
      <div style="display:inline-block;width:48px;height:48px;line-height:48px;border-radius:12px;background:#6366f1;color:#fff;font-weight:700;font-size:20px;text-align:center;">N</div>
      <h1 style="margin:16px 0 0;color:#f0f0f5;font-size:22px;font-weight:700;">${opts.title}</h1>
      <p style="margin:8px 0 0;color:#a0a0b8;font-size:14px;">${opts.subtitle}</p>
    </div>

    <!-- OTP Card -->
    <div style="background:#12121a;border:1px solid rgba(255,255,255,0.06);border-radius:16px;padding:32px;text-align:center;">
      <p style="margin:0 0 12px;color:#6b6b82;font-size:12px;text-transform:uppercase;letter-spacing:2px;font-weight:600;">Your Verification Code</p>
      <div style="background:#1a1a26;border:2px solid #6366f1;border-radius:12px;padding:20px;margin:0 auto;max-width:280px;">
        <span style="font-size:36px;font-weight:800;letter-spacing:12px;color:#f0f0f5;font-family:'Courier New',monospace;">${opts.code}</span>
      </div>
      <p style="margin:16px 0 0;color:#6b6b82;font-size:12px;">Expires in ${expiryLabel}</p>

      ${opts.ctaUrl ? `
      <div style="margin-top:24px;">
        <a href="${opts.ctaUrl}" style="display:inline-block;background:#6366f1;color:#fff;text-decoration:none;padding:12px 32px;border-radius:8px;font-size:14px;font-weight:600;">${opts.ctaText ?? "Continue"}</a>
      </div>
      ` : ""}
    </div>

    <!-- Footer -->
    <div style="text-align:center;margin-top:24px;">
      <p style="color:#6b6b82;font-size:12px;line-height:1.6;">${opts.footer}</p>
      <p style="color:#3e3e50;font-size:11px;margin-top:16px;">Nicast Precision Engineering Pvt. Ltd.</p>
    </div>
  </div>
</body>
</html>`;
}
