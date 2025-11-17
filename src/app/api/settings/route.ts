import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { settings, materialRates, holidays } from "@/lib/db/schema";
import { withAuth } from "@/lib/api/middleware";
import { z } from "zod";

/**
 * GET /api/settings — Get system settings (admin only).
 */
export const GET = withAuth(
  async (_request, { session }) => {
    if (!["super_admin", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 },
      );
    }

    const [settingsRows, ratesRows, holidayRows] = await Promise.all([
      db.select().from(settings),
      db.select().from(materialRates),
      db.select().from(holidays),
    ]);

    // Convert settings rows to key-value map
    const settingsMap: Record<string, unknown> = {};
    for (const row of settingsRows) {
      settingsMap[row.key] = row.value;
    }

    return NextResponse.json({
      success: true,
      data: {
        settings: settingsMap,
        materialRates: ratesRows,
        holidays: holidayRows,
      },
    });
  },
);

const updateSettingsSchema = z.object({
  settings: z.record(z.string(), z.unknown()).optional(),
  materialRates: z
    .array(
      z.object({
        id: z.string().uuid().optional(),
        materialName: z.string().min(1),
        materialCode: z.string().min(1),
        ratePerKg: z.string(),
        currency: z.string().default("INR"),
      }),
    )
    .optional(),
});

/**
 * PATCH /api/settings — Update system settings (super_admin only).
 */
export const PATCH = withAuth(
  async (request, { session }) => {
    if (session.user.role !== "super_admin") {
      return NextResponse.json(
        { success: false, error: "Only Super Admin can update settings" },
        { status: 403 },
      );
    }

    const body = await request.json();
    const parsed = updateSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    // Update key-value settings
    if (parsed.data.settings) {
      for (const [key, value] of Object.entries(parsed.data.settings)) {
        await db
          .insert(settings)
          .values({
            key,
            value: JSON.stringify(value),
            updatedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: settings.key,
            set: {
              value: JSON.stringify(value),
              updatedAt: new Date(),
            },
          });
      }
    }

    return NextResponse.json({ success: true });
  },
);
