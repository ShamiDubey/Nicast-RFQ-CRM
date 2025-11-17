import { neon } from "@neondatabase/serverless";

async function enableExtensions() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL required");

  const sql = neon(databaseUrl);
  await sql`CREATE EXTENSION IF NOT EXISTS vector`;
  console.log("pgvector extension enabled");
}

enableExtensions()
  .then(() => process.exit(0))
  .catch((e) => { console.error(e); process.exit(1); });
