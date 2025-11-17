import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { updateUserSchema } from "@/lib/validations/user";

// ── GET /api/users/[id] — Get user detail ───────────────────────────────────

export const GET = withRateLimit(
  withAuth(
    async (_req, { params, session }) => {
      const id = params.id as string;

      // Non-admin users can only view their own profile
      const userRole = session.user.role;
      if (
        userRole !== "super_admin" &&
        userRole !== "admin" &&
        userRole !== "marketing_lead" &&
        session.user.id !== id
      ) {
        return apiError("Forbidden: You can only view your own profile", 403);
      }

      const [user] = await db
        .select({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          department: users.department,
          phone: users.phone,
          telegramChatId: users.telegramChatId,
          avatarUrl: users.avatarUrl,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (!user) {
        return apiError("User not found", 404);
      }

      return apiSuccess(user);
    },
  ),
);

// ── PATCH /api/users/[id] — Update user ─────────────────────────────────────

export const PATCH = withRateLimit(
  withAuth(
    async (req, { params, session }) => {
      const id = params.id as string;

      // Only admins can update other users; users can update their own non-role fields
      const isAdmin =
        session.user.role === "super_admin" ||
        session.user.role === "admin";
      const isSelf = session.user.id === id;

      if (!isAdmin && !isSelf) {
        return apiError(
          "Forbidden: You can only update your own profile",
          403,
        );
      }

      const { data, error } = await withValidation(req, updateUserSchema);
      if (error) return error;

      // Non-admin users cannot change role or active status
      if (!isAdmin && (data.role !== undefined || data.isActive !== undefined)) {
        return apiError(
          "Forbidden: Only admins can change role or active status",
          403,
        );
      }

      // Verify user exists
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, id))
        .limit(1);

      if (!existing) {
        return apiError("User not found", 404);
      }

      // Build update payload
      const updateFields: Record<string, unknown> = {
        updatedAt: new Date(),
      };

      if (data.name !== undefined) updateFields.name = data.name;
      if (data.role !== undefined) updateFields.role = data.role;
      if (data.department !== undefined)
        updateFields.department = data.department;
      if (data.phone !== undefined) updateFields.phone = data.phone;
      if (data.telegramChatId !== undefined)
        updateFields.telegramChatId = data.telegramChatId;
      if (data.avatarUrl !== undefined) updateFields.avatarUrl = data.avatarUrl;
      if (data.isActive !== undefined) updateFields.isActive = data.isActive;

      const [updated] = await db
        .update(users)
        .set(updateFields)
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          department: users.department,
          phone: users.phone,
          telegramChatId: users.telegramChatId,
          avatarUrl: users.avatarUrl,
          isActive: users.isActive,
          lastLoginAt: users.lastLoginAt,
          createdAt: users.createdAt,
          updatedAt: users.updatedAt,
        });

      return apiSuccess(updated);
    },
  ),
);
