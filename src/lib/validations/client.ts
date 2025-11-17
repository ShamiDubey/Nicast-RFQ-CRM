import { z } from "zod";

// ── Create Client ────────────────────────────────────────────────────────────

export const createClientSchema = z.object({
  companyName: z.string().min(1, "Company name is required").max(255),
  contactName: z.string().max(255).optional(),
  contactEmail: z.string().email("Invalid email").max(320).optional(),
  contactPhone: z.string().max(20).optional(),
  address: z.string().optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).default("India"),
  pincode: z.string().max(10).optional(),
  gstNumber: z.string().max(20).optional(),
  tier: z.string().max(20).default("standard"),
  tags: z.array(z.string()).default([]),
  notes: z.string().optional(),
  accountManagerId: z.string().uuid("Invalid account manager ID").optional(),
});

export type CreateClientInput = z.infer<typeof createClientSchema>;

// ── Update Client ────────────────────────────────────────────────────────────

export const updateClientSchema = z.object({
  companyName: z.string().min(1).max(255).optional(),
  contactName: z.string().max(255).nullable().optional(),
  contactEmail: z.string().email().max(320).nullable().optional(),
  contactPhone: z.string().max(20).nullable().optional(),
  address: z.string().nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  country: z.string().max(100).optional(),
  pincode: z.string().max(10).nullable().optional(),
  gstNumber: z.string().max(20).nullable().optional(),
  tier: z.string().max(20).optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().nullable().optional(),
  accountManagerId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateClientInput = z.infer<typeof updateClientSchema>;

// ── Client List Query ────────────────────────────────────────────────────────

export const clientListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  tier: z.string().max(20).optional(),
  isActive: z
    .string()
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type ClientListQuery = z.infer<typeof clientListQuerySchema>;
