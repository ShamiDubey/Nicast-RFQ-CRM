import { NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { accessRequests } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";

/**
 * GET /api/admin/access-requests — List all access requests (admin only).
 */
export const GET = withAuth(
  async (_request, { session }) => {
    if (!["super_admin", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, error: "Admin access required" },
        { status: 403 },
      );
    }

    const requests = await db
      .select()
      .from(accessRequests)
      .orderBy(desc(accessRequests.createdAt));

    return NextResponse.json({ success: true, data: requests });
  },
);
