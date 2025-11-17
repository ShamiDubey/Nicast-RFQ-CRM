import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { z } from "zod";

/**
 * GET /api/profile — Get current user's profile.
 */
export const GET = withAuth(
  async (_request, { session }) => {
    const userRows = await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        telegramChatId: users.telegramChatId,
        isActive: users.isActive,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
      })
      .from(users)
      .where(eq(users.id, session.user.id))
      .limit(1);

    const profile = userRows[0];
    if (!profile) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true, data: profile });
  },
);

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  telegramChatId: z.string().max(50).optional(),
  currentPassword: z.string().optional(),
  newPassword: z.string().min(8).max(100).optional(),
  notificationPreferences: z.record(z.unknown()).optional(),
});

/**
 * PATCH /api/profile — Update current user's profile.
 */
export const PATCH = withAuth(
  async (request, { session }) => {
    const body = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const updates: Record<string, unknown> = {};

    if (parsed.data.name !== undefined) {
      updates.name = parsed.data.name;
    }

    if (parsed.data.telegramChatId !== undefined) {
      updates.telegramChatId = parsed.data.telegramChatId;
    }

    if (parsed.data.newPassword) {
      if (!parsed.data.currentPassword) {
        return NextResponse.json(
          { success: false, error: "Current password required" },
          { status: 400 },
        );
      }

      // Verify current password
      const { compare, hash } = await import("bcryptjs");
      const userRow = await db
        .select({ passwordHash: users.passwordHash })
        .from(users)
        .where(eq(users.id, session.user.id))
        .limit(1);

      if (!userRow[0]) {
        return NextResponse.json(
          { success: false, error: "User not found" },
          { status: 404 },
        );
      }

      const isValid = await compare(
        parsed.data.currentPassword,
        userRow[0].passwordHash,
      );
      if (!isValid) {
        return NextResponse.json(
          { success: false, error: "Current password is incorrect" },
          { status: 400 },
        );
      }

      updates.passwordHash = await hash(parsed.data.newPassword, 12);
    }

    if (Object.keys(updates).length > 0) {
      await db
        .update(users)
        .set(updates)
        .where(eq(users.id, session.user.id));
    }

    return NextResponse.json({ success: true });
  },
);
