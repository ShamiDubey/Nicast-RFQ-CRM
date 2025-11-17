import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  boolean,
  timestamp,
  integer,
  index,
} from "drizzle-orm/pg-core";

export const holidays = pgTable(
  "holidays",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    name: varchar("name", { length: 255 }).notNull(),
    date: date("date").notNull(),
    year: integer("year").notNull(),

    // Scope
    isNational: boolean("is_national").notNull().default(true),
    state: varchar("state", { length: 100 }),
    description: text("description"),

    // Recurring yearly
    isRecurring: boolean("is_recurring").notNull().default(false),

    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_holidays_date").on(table.date),
    index("idx_holidays_year").on(table.year),
    index("idx_holidays_is_active").on(table.isActive),
  ]
);
