import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * Self-service access requests from new team members.
 * Admin reviews and approves/rejects with role assignment.
 */
export const accessRequests = pgTable(
  "access_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 320 }).notNull(),
    phone: varchar("phone", { length: 20 }),
    department: varchar("department", { length: 100 }),
    reason: text("reason"), // why they need access
    status: varchar("status", { length: 20 }).notNull().default("pending"), // pending | approved | rejected
    assignedRole: varchar("assigned_role", { length: 30 }), // set by admin on approval
    reviewedBy: uuid("reviewed_by"), // admin who reviewed
    reviewNote: text("review_note"), // rejection reason or approval note
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_access_req_email").on(table.email),
    index("idx_access_req_status").on(table.status),
  ],
);
