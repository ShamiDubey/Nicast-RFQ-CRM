import { NextResponse } from "next/server";
import { sendGenericEmail } from "@/lib/email/resend";
import { getAuthSession } from "@/lib/auth/session";

/**
 * GET /api/test-email?to=you@email.com — Send a test email to verify Gmail SMTP works.
 * Requires admin authentication.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const session = await getAuthSession();
  if (!session || !["super_admin", "admin"].includes(session.user.role)) {
    return NextResponse.json(
      { success: false, error: "Admin authentication required" },
      { status: 401 },
    );
  }

  const url = new URL(request.url);
  const to = url.searchParams.get("to");

  if (!to) {
    return NextResponse.json(
      { success: false, error: "Pass ?to=your@email.com" },
      { status: 400 },
    );
  }

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; padding: 32px;">
      <div style="border-bottom: 3px solid #6366f1; padding-bottom: 16px; margin-bottom: 24px;">
        <h1 style="color: #1a1a2e; font-size: 20px; margin: 0;">Nicast CRM</h1>
        <p style="color: #6b6b82; font-size: 12px; margin: 4px 0 0;">Email System Test</p>
      </div>
      <h2 style="color: #22c55e; font-size: 18px;">Email is working!</h2>
      <p style="color: #333; line-height: 1.6;">
        This is a test email from the Nicast RFQ-CRM platform. If you received this,
        the Gmail SMTP integration via Nodemailer is configured correctly.
      </p>
      <div style="background: #f0f0f5; border-radius: 8px; padding: 16px; margin: 24px 0;">
        <p style="color: #333; font-size: 13px; margin: 0;"><strong>Sent via:</strong> Gmail SMTP (Nodemailer)</p>
        <p style="color: #333; font-size: 13px; margin: 4px 0 0;"><strong>From:</strong> ${process.env.GMAIL_USER}</p>
        <p style="color: #333; font-size: 13px; margin: 4px 0 0;"><strong>Time:</strong> ${new Date().toISOString()}</p>
      </div>
      <hr style="border: none; border-top: 1px solid #e5e5e5; margin: 24px 0;" />
      <p style="color: #999; font-size: 11px;">Nicast Precision Engineering Pvt. Ltd.</p>
    </div>
  `;

  try {
    const result = await sendGenericEmail(
      to,
      "Nicast CRM — Email Test Successful",
      html,
    );

    return NextResponse.json({
      success: result.success,
      data: {
        to,
        messageId: result.emailId,
        error: result.error,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
