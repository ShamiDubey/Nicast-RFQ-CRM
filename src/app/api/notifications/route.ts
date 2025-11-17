import { NextResponse } from "next/server";
import { eq, desc, and, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { notificationsLog } from "@/lib/db/schema";
import { withAuth, withRateLimit } from "@/lib/api/middleware";

/**
 * GET /api/notifications — List notifications for the current user.
 * Supports ?page=1&limit=50 query params.
 */
export const GET = withRateLimit(
  withAuth(async (request, { session }) => {
    const url = new URL(request.url);
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50)));

    const [notifications, countResult] = await Promise.all([
      db
        .select()
        .from(notificationsLog)
        .where(eq(notificationsLog.userId, session.user.id))
        .orderBy(desc(notificationsLog.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ count: sql<number>`count(*)` })
        .from(notificationsLog)
        .where(
          and(
            eq(notificationsLog.userId, session.user.id),
            sql`${notificationsLog.readAt} IS NULL`,
          ),
        ),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        notifications,
        unreadCount: Number(countResult[0]?.count ?? 0),
      },
      meta: { page, limit },
    });
  }),
);
