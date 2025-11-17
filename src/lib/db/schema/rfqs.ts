import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  numeric,
  boolean,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { rfqStatusEnum, rfqPriorityEnum } from "./enums";
import { users } from "./users";
import { clients } from "./clients";

export const rfqs = pgTable(
  "rfqs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqNumber: varchar("rfq_number", { length: 50 }).notNull().unique(),
    subject: varchar("subject", { length: 500 }).notNull(),
    description: text("description"),

    // Status & priority
    status: rfqStatusEnum("status").notNull().default("email_received"),
    priority: rfqPriorityEnum("priority").notNull().default("medium"),

    // Relationships
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),
    assignedTo: uuid("assigned_to").references(() => users.id),
    createdBy: uuid("created_by").references(() => users.id),

    // Source tracking
    sourceEmailId: varchar("source_email_id", { length: 255 }),
    sourceEmailFrom: varchar("source_email_from", { length: 320 }),
    sourceEmailDate: timestamp("source_email_date", { withTimezone: true }),

    // Parsed data from AI
    parsedData: jsonb("parsed_data").$type<Record<string, unknown>>(),
    aiConfidenceScore: numeric("ai_confidence_score", {
      precision: 5,
      scale: 4,
    }),

    // Quantities & values
    totalParts: integer("total_parts").default(0),
    estimatedValue: numeric("estimated_value", {
      precision: 15,
      scale: 2,
    }),
    finalQuotedValue: numeric("final_quoted_value", {
      precision: 15,
      scale: 2,
    }),

    // SLA tracking
    slaDeadline: timestamp("sla_deadline", { withTimezone: true }),
    slaBreached: boolean("sla_breached").notNull().default(false),
    slaReminder1At: timestamp("sla_reminder1_at", { withTimezone: true }),
    slaReminder2At: timestamp("sla_reminder2_at", { withTimezone: true }),
    slaEscalationAt: timestamp("sla_escalation_at", { withTimezone: true }),
    slaReminder1Sent: boolean("sla_reminder1_sent").notNull().default(false),
    slaReminder2Sent: boolean("sla_reminder2_sent").notNull().default(false),
    slaEscalationSent: boolean("sla_escalation_sent").notNull().default(false),
    slaPausedAt: timestamp("sla_paused_at", { withTimezone: true }),
    slaPausedRemainingMs: integer("sla_paused_remaining_ms"),

    // Completion
    completedAt: timestamp("completed_at", { withTimezone: true }),
    rejectedAt: timestamp("rejected_at", { withTimezone: true }),
    rejectionReason: text("rejection_reason"),

    // Metadata
    tags: jsonb("tags").$type<string[]>().default([]),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfqs_rfq_number").on(table.rfqNumber),
    index("idx_rfqs_status").on(table.status),
    index("idx_rfqs_priority").on(table.priority),
    index("idx_rfqs_client_id").on(table.clientId),
    index("idx_rfqs_assigned_to").on(table.assignedTo),
    index("idx_rfqs_created_by").on(table.createdBy),
    index("idx_rfqs_created_at").on(table.createdAt),
    index("idx_rfqs_sla_deadline").on(table.slaDeadline),
    index("idx_rfqs_sla_reminder1").on(table.slaReminder1At),
    index("idx_rfqs_sla_reminder2").on(table.slaReminder2At),
    index("idx_rfqs_sla_escalation").on(table.slaEscalationAt),
    index("idx_rfqs_status_assigned").on(table.status, table.assignedTo),
  ]
);
