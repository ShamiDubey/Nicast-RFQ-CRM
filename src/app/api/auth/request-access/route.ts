import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { users, accessRequests, notificationsLog } from "@/lib/db/schema";
import { sendGenericEmail } from "@/lib/email/resend";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().max(20).optional(),
  department: z.string().max(100).optional(),
  reason: z.string().max(500).optional(),
});

/**
 * POST /api/auth/request-access — New user requests platform access.
 * No account created yet — admin must approve first.
 */
export async function POST(request: Request): Promise<NextResponse> {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { name, email, phone, department, reason } = parsed.data;
    const normalizedEmail = email.toLowerCase().trim();

    // Check if already a user
    const existingUser = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    if (existingUser.length > 0) {
      return NextResponse.json(
        { success: false, error: "An account with this email already exists. Try signing in." },
        { status: 409 },
      );
    }

    // Check if already has a pending request
    const existingRequest = await db
      .select({ id: accessRequests.id })
      .from(accessRequests)
      .where(
        and(
          eq(accessRequests.email, normalizedEmail),
          eq(accessRequests.status, "pending"),
        ),
      )
      .limit(1);

    if (existingRequest.length > 0) {
      return NextResponse.json(
        { success: false, error: "You already have a pending request. Please wait for admin approval." },
        { status: 409 },
      );
    }

    // Create access request
    await db.insert(accessRequests).values({
      name,
      email: normalizedEmail,
      phone: phone ?? null,
      department: department ?? null,
      reason: reason ?? null,
    });

    // Notify admin via email
    const adminUsers = await db
      .select({ id: users.id, email: users.email, name: users.name })
      .from(users)
      .where(eq(users.role, "super_admin"))
      .limit(3);

    const appUrl = process.env.NEXTAUTH_URL ?? "http://localhost:3001";

    for (const admin of adminUsers) {
      await sendGenericEmail(
        admin.email,
        `New Access Request — ${name}`,
        `
        <div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto;background:#0a0a0f;padding:32px;border-radius:16px;">
          <div style="text-align:center;margin-bottom:24px;">
            <div style="display:inline-block;width:40px;height:40px;line-height:40px;border-radius:10px;background:#6366f1;color:#fff;font-weight:700;font-size:16px;">N</div>
          </div>
          <h2 style="color:#f0f0f5;font-size:18px;text-align:center;margin:0 0 16px;">New Access Request</h2>
          <div style="background:#12121a;border:1px solid rgba(255,255,255,0.06);border-radius:12px;padding:20px;">
            <p style="color:#a0a0b8;font-size:13px;margin:0 0 8px;"><strong style="color:#f0f0f5;">Name:</strong> ${name}</p>
            <p style="color:#a0a0b8;font-size:13px;margin:0 0 8px;"><strong style="color:#f0f0f5;">Email:</strong> ${normalizedEmail}</p>
            ${phone ? `<p style="color:#a0a0b8;font-size:13px;margin:0 0 8px;"><strong style="color:#f0f0f5;">Phone:</strong> ${phone}</p>` : ""}
            ${department ? `<p style="color:#a0a0b8;font-size:13px;margin:0 0 8px;"><strong style="color:#f0f0f5;">Department:</strong> ${department}</p>` : ""}
            ${reason ? `<p style="color:#a0a0b8;font-size:13px;margin:0;"><strong style="color:#f0f0f5;">Reason:</strong> ${reason}</p>` : ""}
          </div>
          <div style="text-align:center;margin-top:20px;">
            <a href="${appUrl}/settings" style="display:inline-block;background:#6366f1;color:#fff;text-decoration:none;padding:10px 24px;border-radius:8px;font-size:13px;font-weight:600;">Review in Dashboard</a>
          </div>
          <p style="color:#3e3e50;font-size:11px;text-align:center;margin-top:16px;">Nicast CRM — Access Management</p>
        </div>
        `,
      ).catch(() => {}); // don't fail request if email fails

      // Also create in-app notification
      await db.insert(notificationsLog).values({
        userId: admin.id,
        channel: "email",
        status: "sent",
        subject: `New Access Request — ${name}`,
        body: `${name} (${normalizedEmail}) requested access${department ? ` from ${department}` : ""}. Review in Settings.`,
        sentAt: new Date(),
        metadata: { type: "access_request", requesterEmail: normalizedEmail, requesterName: name },
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      message: "Access request submitted. You'll be notified when an admin reviews it.",
    });
  } catch (error) {
    console.error("[RequestAccess]", error);
    return NextResponse.json(
      { success: false, error: "Request failed" },
      { status: 500 },
    );
  }
}
