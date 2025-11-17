import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  index,
  customType,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { rfqs } from "./rfqs";

// ── pgvector custom type (1536-dim for OpenAI embeddings) ───────────────────
const vector = customType<{
  data: number[];
  driverParam: string;
  config: { dimensions: number };
}>({
  dataType(config) {
    return `vector(${config?.dimensions ?? 1536})`;
  },
  fromDriver(value: unknown): number[] {
    // Postgres returns vectors as "[0.1,0.2,...]"
    const str = value as string;
    return str
      .slice(1, -1)
      .split(",")
      .map(Number);
  },
  toDriver(value: number[]): string {
    return `[${value.join(",")}]`;
  },
});

export const rfqEmbeddings = pgTable(
  "rfq_embeddings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    rfqId: uuid("rfq_id")
      .notNull()
      .references(() => rfqs.id, { onDelete: "cascade" }),

    // What was embedded
    contentType: varchar("content_type", { length: 50 }).notNull(),
    contentHash: varchar("content_hash", { length: 64 }).notNull(),
    contentPreview: text("content_preview"),

    // The embedding vector (1536 dimensions for OpenAI text-embedding-3-small)
    embedding: vector("embedding", { dimensions: 1536 }).notNull(),

    // Model metadata
    modelName: varchar("model_name", { length: 100 })
      .notNull()
      .default("text-embedding-3-small"),
    modelVersion: varchar("model_version", { length: 50 }),

    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_rfq_embeddings_rfq_id").on(table.rfqId),
    index("idx_rfq_embeddings_content_type").on(table.contentType),
    index("idx_rfq_embeddings_content_hash").on(table.contentHash),
    // HNSW index for fast similarity search
    index("idx_rfq_embeddings_vector").using(
      "hnsw",
      sql`${table.embedding} vector_cosine_ops`
    ),
  ]
);
