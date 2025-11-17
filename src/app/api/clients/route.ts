import { db } from "@/lib/db";
import { clients } from "@/lib/db/schema";
import { eq, and, or, desc, ilike, count } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import {
  apiSuccess,
  apiError,
  apiPaginated,
  buildPaginationMeta,
} from "@/lib/api/response";
import {
  clientListQuerySchema,
  createClientSchema,
} from "@/lib/validations/client";

// ── GET /api/clients — List clients with search ─────────────────────────────

export const GET = withRateLimit(
  withAuth(async (req) => {
    const url = new URL(req.url);
    const rawParams = Object.fromEntries(url.searchParams.entries());

    const parsed = clientListQuerySchema.safeParse(rawParams);
    if (!parsed.success) {
      const messages = parsed.error.errors.map(
        (e) => `${e.path.join(".")}: ${e.message}`,
      );
      return apiError(`Invalid query: ${messages.join("; ")}`, 400);
    }

    const { search, tier, isActive, page, limit } = parsed.data;

    // Build WHERE conditions
    const conditions = [];

    if (search) {
      conditions.push(
        or(
          ilike(clients.companyName, `%${search}%`),
          ilike(clients.contactName, `%${search}%`),
          ilike(clients.contactEmail, `%${search}%`),
        ),
      );
    }
    if (tier) {
      conditions.push(eq(clients.tier, tier));
    }
    if (isActive !== undefined) {
      conditions.push(eq(clients.isActive, isActive));
    }

    const whereClause =
      conditions.length > 0 ? and(...conditions) : undefined;

    const offset = (page - 1) * limit;

    const [totalResult, clientRows] = await Promise.all([
      db.select({ value: count() }).from(clients).where(whereClause),
      db
        .select({
          id: clients.id,
          companyName: clients.companyName,
          contactName: clients.contactName,
          contactEmail: clients.contactEmail,
          contactPhone: clients.contactPhone,
          city: clients.city,
          state: clients.state,
          country: clients.country,
          tier: clients.tier,
          totalRfqs: clients.totalRfqs,
          convertedRfqs: clients.convertedRfqs,
          conversionRate: clients.conversionRate,
          totalOrderValue: clients.totalOrderValue,
          lastRfqAt: clients.lastRfqAt,
          accountManagerId: clients.accountManagerId,
          isActive: clients.isActive,
          createdAt: clients.createdAt,
        })
        .from(clients)
        .where(whereClause)
        .orderBy(desc(clients.createdAt))
        .limit(limit)
        .offset(offset),
    ]);

    const total = totalResult[0]?.value ?? 0;
    const meta = buildPaginationMeta(total, page, limit);

    return apiPaginated(clientRows, meta);
  }),
);

// ── POST /api/clients — Create client ───────────────────────────────────────

export const POST = withRateLimit(
  withAuth(
    async (req, _ctx) => {
      const { data, error } = await withValidation(req, createClientSchema);
      if (error) return error;

      const [newClient] = await db
        .insert(clients)
        .values({
          companyName: data.companyName,
          contactName: data.contactName,
          contactEmail: data.contactEmail,
          contactPhone: data.contactPhone,
          address: data.address,
          city: data.city,
          state: data.state,
          country: data.country,
          pincode: data.pincode,
          gstNumber: data.gstNumber,
          tier: data.tier,
          tags: data.tags,
          notes: data.notes,
          accountManagerId: data.accountManagerId,
        })
        .returning();

      return apiSuccess(newClient, 201);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
  ),
);
