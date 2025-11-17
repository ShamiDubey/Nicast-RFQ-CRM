import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  boolean,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export const materialRates = pgTable(
  "material_rates",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    materialName: varchar("material_name", { length: 255 }).notNull(),
    materialGrade: varchar("material_grade", { length: 100 }),
    category: varchar("category", { length: 100 }),

    // Rate per unit
    ratePerUnit: numeric("rate_per_unit", { precision: 15, scale: 2 })
      .notNull(),
    unit: varchar("unit", { length: 20 }).notNull().default("kg"),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),

    // Supplier info
    supplierName: varchar("supplier_name", { length: 255 }),
    supplierContact: varchar("supplier_contact", { length: 320 }),

    // Validity
    effectiveFrom: timestamp("effective_from", { withTimezone: true })
      .notNull()
      .defaultNow(),
    effectiveTo: timestamp("effective_to", { withTimezone: true }),

    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),

    updatedBy: uuid("updated_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_material_rates_name").on(table.materialName),
    index("idx_material_rates_grade").on(table.materialGrade),
    index("idx_material_rates_category").on(table.category),
    index("idx_material_rates_is_active").on(table.isActive),
    index("idx_material_rates_effective").on(
      table.effectiveFrom,
      table.effectiveTo
    ),
  ]
);
