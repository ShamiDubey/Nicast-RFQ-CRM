import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type DbInstance = ReturnType<typeof drizzle<typeof schema>>;

function createDb(): DbInstance {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL environment variable is not set. " +
        "Please add it to your .env.local file."
    );
  }
  const sql = neon(url);
  return drizzle(sql, { schema });
}

// Lazy initialization — only connects when first accessed at runtime, not at build time
let _db: DbInstance | null = null;

function getDb(): DbInstance {
  if (!_db) {
    _db = createDb();
  }
  return _db;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db: DbInstance = new Proxy({} as any, {
  get(_target, prop, receiver) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, receiver);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export { schema };
