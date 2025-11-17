import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  boolean,
  index,
} from "drizzle-orm/pg-core";

/**
 * OTP codes for password reset, email verification, and user invites.
 * Codes expire after 10 minutes and can only be used once.
 */
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: varchar("email", { length: 320 }).notNull(),
    code: varchar("code", { length: 6 }).notNull(),
    type: varchar("type", { length: 20 }).notNull(), // "password_reset" | "invite" | "verify"
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    isUsed: boolean("is_used").notNull().default(false),
    metadata: varchar("metadata", { length: 1000 }), // JSON string for extra data (role, name for invites)
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_otp_email").on(table.email),
    index("idx_otp_code").on(table.code),
    index("idx_otp_expires").on(table.expiresAt),
  ],
);
