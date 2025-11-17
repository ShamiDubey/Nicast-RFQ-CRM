import {
  pgTable,
  uuid,
  text,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { decisionOutcomeEnum } from "./enums";
import { rfqs } from "./rfqs";
import { users } from "./users";

export const rfqDecisions = pgTable(
  "rfq_decisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    // Decision details
    outcome: decisionOutcomeEnum("outcome").notNull(),
    reason: text("reason").notNull(),
    comments: text("comments"),

    // Who made the decision
    decidedBy: uuid("decided_by")
      .notNull()
      .references(() => users.id),

    // AI recommendation context
    aiRecommendation: text("ai_recommendation"),
    aiConfidenceScore: numeric("ai_confidence_score", {
      precision: 5,
      scale: 4,
    }),
    aiReasoningData: jsonb("ai_reasoning_data").$type<Record<string, unknown>>(),

    // Whether the human agreed with AI
    agreedWithAi: text("agreed_with_ai"),

    // Linked cost sheet version at time of decision
    costSheetId: uuid("cost_sheet_id"),

    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_decisions_rfq_id").on(table.rfqId),
    index("idx_rfq_decisions_outcome").on(table.outcome),
    index("idx_rfq_decisions_decided_by").on(table.decidedBy),
    index("idx_rfq_decisions_created_at").on(table.createdAt),
  ]
);
