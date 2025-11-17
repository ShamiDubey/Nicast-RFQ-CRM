import { NextResponse } from "next/server";
import { checkForNewEmails } from "@/lib/email/gmail-checker";
import { getAuthSession } from "@/lib/auth/session";

/**
 * GET /api/check-emails — Check Gmail for new RFQ emails and process them.
 *
 * Access: Cron secret OR logged-in admin/super_admin.
 */
export async function GET(request: Request): Promise<NextResponse> {
  // Method 1: Cron secret
  const authHeader = request.headers.get("authorization");
  const isCronAuth = authHeader === `Bearer ${process.env.CRON_SECRET}`;

  // Method 2: Logged-in admin session
  let isAdminSession = false;
  if (!isCronAuth) {
    const session = await getAuthSession();
    isAdminSession = !!session && ["super_admin", "admin"].includes(session.user.role);
  }

  if (!isCronAuth && !isAdminSession) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Login as admin or use cron secret." },
      { status: 401 },
    );
  }

  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    return NextResponse.json(
      { success: false, error: "GMAIL_USER and GMAIL_APP_PASSWORD not configured" },
      { status: 500 },
    );
  }

  try {
    const result = await checkForNewEmails();

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        checkedAt: new Date().toISOString(),
        email: process.env.GMAIL_USER,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[CheckEmails] Failed: ${message}`);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
