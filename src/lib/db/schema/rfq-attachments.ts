import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { attachmentTypeEnum } from "./enums";
import { rfqs } from "./rfqs";
import { users } from "./users";

export const rfqAttachments = pgTable(
  "rfq_attachments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    fileName: varchar("file_name", { length: 500 }).notNull(),
    fileType: attachmentTypeEnum("file_type").notNull(),
    mimeType: varchar("mime_type", { length: 100 }).notNull(),
    fileSizeBytes: integer("file_size_bytes").notNull(),
    s3Key: text("s3_key").notNull(),
    s3Bucket: varchar("s3_bucket", { length: 100 }).notNull(),

    // Optional part-level link
    rfqPartId: uuid("rfq_part_id"),

    uploadedBy: uuid("uploaded_by").references(() => users.id),
    description: text("description"),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_attachments_rfq_id").on(table.rfqId),
    index("idx_rfq_attachments_file_type").on(table.fileType),
    index("idx_rfq_attachments_uploaded_by").on(table.uploadedBy),
  ]
);
