import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { settingValueTypeEnum } from "./enums";
import { users } from "./users";

export const settings = pgTable(
  "settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    key: varchar("key", { length: 255 }).notNull().unique(),
    value: text("value").notNull(),
    valueType: settingValueTypeEnum("value_type").notNull().default("string"),

    // Grouping
    category: varchar("category", { length: 100 }).notNull().default("general"),
    label: varchar("label", { length: 255 }),
    description: text("description"),

    // Who last changed it
    updatedBy: uuid("updated_by").references(() => users.id),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_settings_key").on(table.key),
    index("idx_settings_category").on(table.category),
  ]
);
