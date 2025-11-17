import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { auditActionEnum } from "./enums";
import { users } from "./users";

/**
 * Immutable system-wide audit trail.
 * Rows are NEVER updated or deleted.
 */
export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Who
    userId: uuid("user_id").references(() => users.id),
    userEmail: varchar("user_email", { length: 320 }),
    userRole: varchar("user_role", { length: 50 }),

    // What
    action: auditActionEnum("action").notNull(),
    entityType: varchar("entity_type", { length: 100 }).notNull(),
    entityId: uuid("entity_id"),

    // Change details
    oldValue: jsonb("old_value").$type<Record<string, unknown>>(),
    newValue: jsonb("new_value").$type<Record<string, unknown>>(),
    description: text("description"),

    // Request context
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: text("user_agent"),
    requestPath: varchar("request_path", { length: 500 }),
    requestMethod: varchar("request_method", { length: 10 }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_audit_log_user_id").on(table.userId),
    index("idx_audit_log_action").on(table.action),
    index("idx_audit_log_entity").on(table.entityType, table.entityId),
    index("idx_audit_log_created_at").on(table.createdAt),
    index("idx_audit_log_user_action").on(table.userId, table.action),
  ]
);
