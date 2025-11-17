import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notificationsLog } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";

/**
 * PATCH /api/notifications/read-all — Mark all notifications as read.
 */
export const PATCH = withAuth(
  async (_request, { session }) => {
    await db
      .update(notificationsLog)
      .set({ readAt: new Date() })
      .where(
        sql`${notificationsLog.userId} = ${session.user.id} AND ${notificationsLog.readAt} IS NULL`,
      );

    return NextResponse.json({ success: true });
  },
);
