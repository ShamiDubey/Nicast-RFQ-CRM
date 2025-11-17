import {
  pgTable,
  uuid,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { timelineEventTypeEnum } from "./enums";
import { rfqs } from "./rfqs";
import { users } from "./users";

/**
 * Append-only event log for RFQ activity.
 * Rows are NEVER updated or deleted — new events are always inserted.
 */
export const rfqTimeline = pgTable(
  "rfq_timeline",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    eventType: timelineEventTypeEnum("event_type").notNull(),
    title: text("title").notNull(),
    description: text("description"),

    // Who triggered the event (null for system/AI events)
    actorId: uuid("actor_id").references(() => users.id),
    actorName: text("actor_name"),

    // Flexible event payload
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    // Status transition tracking
    fromStatus: text("from_status"),
    toStatus: text("to_status"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_timeline_rfq_id").on(table.rfqId),
    index("idx_rfq_timeline_event_type").on(table.eventType),
    index("idx_rfq_timeline_actor_id").on(table.actorId),
    index("idx_rfq_timeline_created_at").on(table.createdAt),
    index("idx_rfq_timeline_rfq_created").on(table.rfqId, table.createdAt),
  ]
);
