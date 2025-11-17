import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { rfqs } from "./rfqs";

export const rfqParts = pgTable(
  "rfq_parts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    partNumber: varchar("part_number", { length: 100 }),
    partName: varchar("part_name", { length: 255 }).notNull(),
    description: text("description"),

    // Specifications
    material: varchar("material", { length: 255 }),
    materialGrade: varchar("material_grade", { length: 100 }),
    finish: varchar("finish", { length: 255 }),
    tolerance: varchar("tolerance", { length: 100 }),
    drawingNumber: varchar("drawing_number", { length: 100 }),

    // Dimensions
    length: numeric("length", { precision: 12, scale: 4 }),
    width: numeric("width", { precision: 12, scale: 4 }),
    height: numeric("height", { precision: 12, scale: 4 }),
    weight: numeric("weight", { precision: 12, scale: 4 }),
    dimensionUnit: varchar("dimension_unit", { length: 10 }).default("mm"),
    weightUnit: varchar("weight_unit", { length: 10 }).default("kg"),

    // Quantity & pricing
    quantity: integer("quantity").notNull().default(1),
    unitPrice: numeric("unit_price", { precision: 15, scale: 2 }),
    totalPrice: numeric("total_price", { precision: 15, scale: 2 }),

    // Manufacturing details
    processType: varchar("process_type", { length: 100 }),
    heatTreatment: varchar("heat_treatment", { length: 255 }),
    testingRequirements: text("testing_requirements"),

    // AI-parsed specifications
    parsedSpecs: jsonb("parsed_specs").$type<Record<string, unknown>>(),

    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_parts_rfq_id").on(table.rfqId),
    index("idx_rfq_parts_part_number").on(table.partNumber),
    index("idx_rfq_parts_material").on(table.material),
  ]
);
