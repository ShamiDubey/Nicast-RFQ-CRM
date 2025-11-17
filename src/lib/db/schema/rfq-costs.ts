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
import { rfqs } from "./rfqs";
import { users } from "./users";

/**
 * Versioned cost sheets — immutable once created.
 * New versions are inserted as separate rows; old versions are never modified.
 */
export const rfqCosts = pgTable(
  "rfq_costs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    version: integer("version").notNull().default(1),

    // Material costs
    materialCost: numeric("material_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    materialDescription: text("material_description"),

    // Manufacturing costs
    machiningCost: numeric("machining_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    labourCost: numeric("labour_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    overheadCost: numeric("overhead_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    heatTreatmentCost: numeric("heat_treatment_cost", {
      precision: 15,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    surfaceTreatmentCost: numeric("surface_treatment_cost", {
      precision: 15,
      scale: 2,
    })
      .notNull()
      .default("0.00"),
    testingCost: numeric("testing_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    packagingCost: numeric("packaging_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    transportCost: numeric("transport_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),

    // Totals
    subtotal: numeric("subtotal", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    marginPercent: numeric("margin_percent", { precision: 5, scale: 2 })
      .notNull()
      .default("0.00"),
    marginAmount: numeric("margin_amount", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),
    totalCost: numeric("total_cost", { precision: 15, scale: 2 })
      .notNull()
      .default("0.00"),

    // Detailed line items breakdown
    lineItems: jsonb("line_items").$type<Record<string, unknown>[]>(),

    // AI-generated cost estimate
    isAiGenerated: boolean("is_ai_generated").notNull().default(false),
    aiModel: varchar("ai_model", { length: 100 }),
    aiConfidence: numeric("ai_confidence", { precision: 5, scale: 4 }),

    notes: text("notes"),
    createdBy: uuid("created_by").references(() => users.id),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_costs_rfq_id").on(table.rfqId),
    index("idx_rfq_costs_version").on(table.rfqId, table.version),
    index("idx_rfq_costs_created_by").on(table.createdBy),
    index("idx_rfq_costs_created_at").on(table.createdAt),
  ]
);
