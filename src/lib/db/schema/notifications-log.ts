import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { notificationChannelEnum, notificationStatusEnum } from "./enums";
import { users } from "./users";
import { rfqs } from "./rfqs";

export const notificationsLog = pgTable(
  "notifications_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Recipient
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),

    // Context
    rfqId: uuid("rfq_id").references(() => rfqs.id, { onDelete: "set null" }),

    // Notification content
    channel: notificationChannelEnum("channel").notNull(),
    status: notificationStatusEnum("status").notNull().default("pending"),
    subject: varchar("subject", { length: 500 }),
    body: text("body").notNull(),

    // Delivery tracking
    sentAt: timestamp("sent_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),
    failureReason: text("failure_reason"),

    // External IDs (message IDs from email/Telegram)
    externalId: varchar("external_id", { length: 255 }),

    // Retry tracking
    retryCount: varchar("retry_count", { length: 10 }).default("0"),

    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_notifications_user_id").on(table.userId),
    index("idx_notifications_rfq_id").on(table.rfqId),
    index("idx_notifications_channel").on(table.channel),
    index("idx_notifications_status").on(table.status),
    index("idx_notifications_created_at").on(table.createdAt),
  ]
);
