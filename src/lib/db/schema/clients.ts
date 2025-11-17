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
import { users } from "./users";

export const clients = pgTable(
  "clients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    companyName: varchar("company_name", { length: 255 }).notNull(),
    contactName: varchar("contact_name", { length: 255 }),
    contactEmail: varchar("contact_email", { length: 320 }),
    contactPhone: varchar("contact_phone", { length: 20 }),
    address: text("address"),
    city: varchar("city", { length: 100 }),
    state: varchar("state", { length: 100 }),
    country: varchar("country", { length: 100 }).default("India"),
    pincode: varchar("pincode", { length: 10 }),
    gstNumber: varchar("gst_number", { length: 20 }),

    // Conversion metrics
    totalRfqs: integer("total_rfqs").notNull().default(0),
    convertedRfqs: integer("converted_rfqs").notNull().default(0),
    conversionRate: numeric("conversion_rate", {
      precision: 5,
      scale: 2,
    }).default("0.00"),
    totalOrderValue: numeric("total_order_value", {
      precision: 15,
      scale: 2,
    }).default("0.00"),
    averageOrderValue: numeric("average_order_value", {
      precision: 15,
      scale: 2,
    }).default("0.00"),
    lastRfqAt: timestamp("last_rfq_at", { withTimezone: true }),
    lastOrderAt: timestamp("last_order_at", { withTimezone: true }),

    // Classification
    tier: varchar("tier", { length: 20 }).default("standard"),
    tags: jsonb("tags").$type<string[]>().default([]),
    notes: text("notes"),

    // Relationships
    accountManagerId: uuid("account_manager_id").references(() => users.id),

    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_clients_company_name").on(table.companyName),
    index("idx_clients_contact_email").on(table.contactEmail),
    index("idx_clients_account_manager").on(table.accountManagerId),
    index("idx_clients_tier").on(table.tier),
    index("idx_clients_created_at").on(table.createdAt),
  ]
);
