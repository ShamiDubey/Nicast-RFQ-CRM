import { db } from "@/lib/db";
import { clients, users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { withAuth, withRateLimit, withValidation } from "@/lib/api/middleware";
import { apiSuccess, apiError } from "@/lib/api/response";
import { updateClientSchema } from "@/lib/validations/client";

// ── GET /api/clients/[id] — Get client detail ───────────────────────────────

export const GET = withRateLimit(
  withAuth(async (_req, { params }) => {
    const id = params.id as string;

    const [client] = await db
      .select({
        id: clients.id,
        companyName: clients.companyName,
        contactName: clients.contactName,
        contactEmail: clients.contactEmail,
        contactPhone: clients.contactPhone,
        address: clients.address,
        city: clients.city,
        state: clients.state,
        country: clients.country,
        pincode: clients.pincode,
        gstNumber: clients.gstNumber,
        totalRfqs: clients.totalRfqs,
        convertedRfqs: clients.convertedRfqs,
        conversionRate: clients.conversionRate,
        totalOrderValue: clients.totalOrderValue,
        averageOrderValue: clients.averageOrderValue,
        lastRfqAt: clients.lastRfqAt,
        lastOrderAt: clients.lastOrderAt,
        tier: clients.tier,
        tags: clients.tags,
        notes: clients.notes,
        accountManagerId: clients.accountManagerId,
        accountManagerName: users.name,
        isActive: clients.isActive,
        createdAt: clients.createdAt,
        updatedAt: clients.updatedAt,
      })
      .from(clients)
      .leftJoin(users, eq(clients.accountManagerId, users.id))
      .where(eq(clients.id, id))
      .limit(1);

    if (!client) {
      return apiError("Client not found", 404);
    }

    return apiSuccess(client);
  }),
);

// ── PATCH /api/clients/[id] — Update client ─────────────────────────────────

export const PATCH = withRateLimit(
  withAuth(
    async (req, { params }) => {
      const id = params.id as string;

      const { data, error } = await withValidation(req, updateClientSchema);
      if (error) return error;

      // Verify client exists
      const [existing] = await db
        .select({ id: clients.id })
        .from(clients)
        .where(eq(clients.id, id))
        .limit(1);

      if (!existing) {
        return apiError("Client not found", 404);
      }

      // Build update payload from only the provided fields
      const updateFields: Record<string, unknown> = {
        updatedAt: new Date(),
      };

      if (data.companyName !== undefined)
        updateFields.companyName = data.companyName;
      if (data.contactName !== undefined)
        updateFields.contactName = data.contactName;
      if (data.contactEmail !== undefined)
        updateFields.contactEmail = data.contactEmail;
      if (data.contactPhone !== undefined)
        updateFields.contactPhone = data.contactPhone;
      if (data.address !== undefined) updateFields.address = data.address;
      if (data.city !== undefined) updateFields.city = data.city;
      if (data.state !== undefined) updateFields.state = data.state;
      if (data.country !== undefined) updateFields.country = data.country;
      if (data.pincode !== undefined) updateFields.pincode = data.pincode;
      if (data.gstNumber !== undefined)
        updateFields.gstNumber = data.gstNumber;
      if (data.tier !== undefined) updateFields.tier = data.tier;
      if (data.tags !== undefined) updateFields.tags = data.tags;
      if (data.notes !== undefined) updateFields.notes = data.notes;
      if (data.accountManagerId !== undefined)
        updateFields.accountManagerId = data.accountManagerId;
      if (data.isActive !== undefined) updateFields.isActive = data.isActive;

      const [updated] = await db
        .update(clients)
        .set(updateFields)
        .where(eq(clients.id, id))
        .returning();

      return apiSuccess(updated);
    },
    [
      "super_admin",
      "admin",
      "marketing_lead",
    ],
  ),
);
