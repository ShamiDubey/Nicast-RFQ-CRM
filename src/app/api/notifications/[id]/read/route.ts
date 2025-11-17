import { NextResponse } from "next/server";
import { eq, and } from "drizzle-orm";
import { db } from "@/lib/db";
import { notificationsLog } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";

/**
 * PATCH /api/notifications/[id]/read — Mark a notification as read.
 */
export const PATCH = withAuth(
  async (
    _request,
    { session, params },
  ) => {
    const id = params["id"]!;

    await db
      .update(notificationsLog)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notificationsLog.id, id),
          eq(notificationsLog.userId, session.user.id),
        ),
      );

    return NextResponse.json({ success: true });
  },
);
