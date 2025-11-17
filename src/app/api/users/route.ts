import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq, and, or, desc, ilike, count } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import {
  apiSuccess,
  apiError,
  apiPaginated,
  buildPaginationMeta,
} from "@/lib/api/response";
import { userListQuerySchema, createUserSchema } from "@/lib/validations/user";

// ── GET /api/users — List users ─────────────────────────────────────────────

export const GET = withRateLimit(
  withAuth(
    async (req) => {
      const url = new URL(req.url);
      const rawParams = Object.fromEntries(url.searchParams.entries());

      const parsed = userListQuerySchema.safeParse(rawParams);
      if (!parsed.success) {
        const messages = parsed.error.errors.map(
          (e) => `${e.path.join(".")}: ${e.message}`,
        );
        return apiError(`Invalid query: ${messages.join("; ")}`, 400);
      }

      const { search, role, isActive, page, limit } = parsed.data;

      // Build WHERE conditions
      const conditions = [];

      if (search) {
        conditions.push(
          or(
            ilike(users.name, `%${search}%`),
            ilike(users.email, `%${search}%`),
          ),
        );
      }
      if (role) {
        conditions.push(eq(users.role, role));
      }
      if (isActive !== undefined) {
        conditions.push(eq(users.isActive, isActive));
      }

      const whereClause =
        conditions.length > 0 ? and(...conditions) : undefined;

      const offset = (page - 1) * limit;

      const [totalResult, userRows] = await Promise.all([
        db.select({ value: count() }).from(users).where(whereClause),
        db
          .select({
            id: users.id,
            email: users.email,
            name: users.name,
            role: users.role,
            department: users.department,
            phone: users.phone,
            avatarUrl: users.avatarUrl,
            isActive: users.isActive,
            lastLoginAt: users.lastLoginAt,
            createdAt: users.createdAt,
          })
          .from(users)
          .where(whereClause)
          .orderBy(desc(users.createdAt))
          .limit(limit)
          .offset(offset),
      ]);

      const total = totalResult[0]?.value ?? 0;
      const meta = buildPaginationMeta(total, page, limit);

      return apiPaginated(userRows, meta);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
    ],
  ),
);

// ── POST /api/users — Create user (admin only) ─────────────────────────────

export const POST = withRateLimit(
  withAuth(
    async (req) => {
      const { data, error } = await withValidation(req, createUserSchema);
      if (error) return error;

      // Check for duplicate email
      const [existing] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, data.email))
        .limit(1);

      if (existing) {
        return apiError("A user with this email already exists", 409);
      }

      // Hash password
      const passwordHash = await bcrypt.hash(data.password, 12);

      const [newUser] = await db
        .insert(users)
        .values({
          email: data.email,
          name: data.name,
          passwordHash,
          role: data.role,
          department: data.department,
          phone: data.phone,
          telegramChatId: data.telegramChatId,
          avatarUrl: data.avatarUrl,
        })
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          department: users.department,
          phone: users.phone,
          avatarUrl: users.avatarUrl,
          isActive: users.isActive,
          createdAt: users.createdAt,
        });

      return apiSuccess(newUser, 201);
    },
    ["super_admin", "admin"],
  ),
);
