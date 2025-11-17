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
import { orderStatusEnum } from "./enums";
import { rfqs } from "./rfqs";
import { clients } from "./clients";
import { users } from "./users";

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderNumber: varchar("order_number", { length: 50 }).notNull().unique(),

    // Linked RFQ (the quotation that led to this order)
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id),
    clientId: uuid("client_id")
      .notNull()
      .references(() => clients.id),

    status: orderStatusEnum("status").notNull().default("confirmed"),

    // Value
    orderValue: numeric("order_value", { precision: 15, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 3 }).notNull().default("INR"),

    // Quantities
    totalQuantity: integer("total_quantity").notNull().default(0),

    // Purchase order details
    poNumber: varchar("po_number", { length: 100 }),
    poDate: timestamp("po_date", { withTimezone: true }),
    poDocument: text("po_document"),

    // Delivery
    expectedDeliveryDate: timestamp("expected_delivery_date", {
      withTimezone: true,
    }),
    actualDeliveryDate: timestamp("actual_delivery_date", {
      withTimezone: true,
    }),
    deliveryAddress: text("delivery_address"),

    // Quality feedback loop
    qualityRating: integer("quality_rating"),
    deliveryRating: integer("delivery_rating"),
    clientFeedback: text("client_feedback"),

    // Profit tracking for feedback to cost estimation
    actualMaterialCost: numeric("actual_material_cost", {
      precision: 15,
      scale: 2,
    }),
    actualLabourCost: numeric("actual_labour_cost", {
      precision: 15,
      scale: 2,
    }),
    actualTotalCost: numeric("actual_total_cost", {
      precision: 15,
      scale: 2,
    }),
    profitMargin: numeric("profit_margin", { precision: 5, scale: 2 }),

    // Assignment
    managedBy: uuid("managed_by").references(() => users.id),

    notes: text("notes"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_orders_order_number").on(table.orderNumber),
    index("idx_orders_rfq_id").on(table.rfqId),
    index("idx_orders_client_id").on(table.clientId),
    index("idx_orders_status").on(table.status),
    index("idx_orders_managed_by").on(table.managedBy),
    index("idx_orders_created_at").on(table.createdAt),
  ]
);
