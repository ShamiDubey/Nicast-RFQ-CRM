import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { processedEmailStatusEnum } from "./enums";
import { rfqs } from "./rfqs";

export const processedEmails = pgTable(
  "processed_emails",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Email identification for dedup
    messageId: varchar("message_id", { length: 500 }).notNull().unique(),
    inReplyTo: varchar("in_reply_to", { length: 500 }),
    threadId: varchar("thread_id", { length: 500 }),

    // Email metadata
    fromAddress: varchar("from_address", { length: 320 }).notNull(),
    toAddress: varchar("to_address", { length: 320 }),
    ccAddresses: text("cc_addresses"),
    subject: varchar("subject", { length: 500 }),
    receivedAt: timestamp("received_at", { withTimezone: true }).notNull(),

    // Processing
    status: processedEmailStatusEnum("status")
      .notNull()
      .default("received"),
    processedAt: timestamp("processed_at", { withTimezone: true }),
    errorMessage: text("error_message"),

    // Linked RFQ (once created)
    rfqId: uuid("rfq_id").references(() => rfqs.id, { onDelete: "set null" }),

    // Raw email storage
    rawHeaders: jsonb("raw_headers").$type<Record<string, string>>(),
    bodyPreview: text("body_preview"),
    s3RawKey: text("s3_raw_key"),

    // Duplicate detection
    contentHash: varchar("content_hash", { length: 64 }),
    duplicateOfId: uuid("duplicate_of_id"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_processed_emails_message_id").on(table.messageId),
    index("idx_processed_emails_from").on(table.fromAddress),
    index("idx_processed_emails_status").on(table.status),
    index("idx_processed_emails_rfq_id").on(table.rfqId),
    index("idx_processed_emails_received_at").on(table.receivedAt),
    index("idx_processed_emails_content_hash").on(table.contentHash),
    index("idx_processed_emails_thread_id").on(table.threadId),
  ]
);
