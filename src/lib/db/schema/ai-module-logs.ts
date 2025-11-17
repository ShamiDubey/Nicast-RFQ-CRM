import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  boolean,
  index,
} from "drizzle-orm/pg-core";
import { aiModuleEnum } from "./enums";
import { rfqs } from "./rfqs";
import { users } from "./users";

export const aiModuleLogs = pgTable(
  "ai_module_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    module: aiModuleEnum("module").notNull(),
    rfqId: uuid("rfq_id").references(() => rfqs.id, { onDelete: "set null" }),
    triggeredBy: uuid("triggered_by").references(() => users.id),

    // Request details
    modelName: varchar("model_name", { length: 100 }).notNull(),
    modelVersion: varchar("model_version", { length: 50 }),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    totalTokens: integer("total_tokens"),

    // Cost tracking
    estimatedCostUsd: numeric("estimated_cost_usd", {
      precision: 10,
      scale: 6,
    }),

    // Timing
    latencyMs: integer("latency_ms"),

    // Input/output
    inputPayload: jsonb("input_payload").$type<Record<string, unknown>>(),
    outputPayload: jsonb("output_payload").$type<Record<string, unknown>>(),

    // Status
    isSuccess: boolean("is_success").notNull().default(true),
    errorMessage: text("error_message"),
    errorCode: varchar("error_code", { length: 50 }),

    // Confidence & quality metrics
    confidenceScore: numeric("confidence_score", { precision: 5, scale: 4 }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_ai_module_logs_module").on(table.module),
    index("idx_ai_module_logs_rfq_id").on(table.rfqId),
    index("idx_ai_module_logs_created_at").on(table.createdAt),
    index("idx_ai_module_logs_is_success").on(table.isSuccess),
    index("idx_ai_module_logs_model").on(table.modelName),
  ]
);
