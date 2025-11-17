import { z } from "zod";

// ── Enum Values ──────────────────────────────────────────────────────────────

const userRoleValues = [
  "super_admin",
  "admin",
  "marketing_lead",
  "marketing_member",
  "qnpd_engineer",
  "viewer",
] as const;

// ── Create User (Admin Only) ─────────────────────────────────────────────────

export const createUserSchema = z.object({
  email: z.string().email("Invalid email address").max(320),
  name: z.string().min(1, "Name is required").max(255),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  role: z.enum(userRoleValues).default("viewer"),
  department: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  telegramChatId: z.string().max(50).optional(),
  avatarUrl: z.string().url().optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

// ── Update User ──────────────────────────────────────────────────────────────

export const updateUserSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  role: z.enum(userRoleValues).optional(),
  department: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  telegramChatId: z.string().max(50).optional(),
  avatarUrl: z.string().url().nullable().optional(),
  isActive: z.boolean().optional(),
});

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

// ── User List Query ──────────────────────────────────────────────────────────

export const userListQuerySchema = z.object({
  search: z.string().max(200).optional(),
  role: z.enum(userRoleValues).optional(),
  isActive: z
    .string()
    .transform((v) => v === "true")
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type UserListQuery = z.infer<typeof userListQuerySchema>;
