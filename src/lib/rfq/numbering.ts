/**
 * RFQ number generation.
 *
 * Client format: NCPT-YY-DD-MM-NNN
 * Example: NCPT-26-27-03-001 (March 27, 2026, first RFQ of the day)
 *
 * NCPT = Nicast Project
 * YY = 2-digit year
 * DD = day of month
 * MM = month
 * NNN = sequential number per day (001, 002, ...)
 */

import { sql, gte } from "drizzle-orm";
import { db } from "@/lib/db";
import { rfqs } from "@/lib/db/schema";

/**
 * Generate a project-style RFQ number matching client format.
 * Uses DB count of today's RFQs for sequential numbering.
 */
export async function generateRFQNumber(): Promise<string> {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const day = now.getDate().toString().padStart(2, "0");
  const month = (now.getMonth() + 1).toString().padStart(2, "0");

  // Count today's RFQs for sequential number
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const countResult = await db
    .select({ value: sql<number>`count(*)` })
    .from(rfqs)
    .where(gte(rfqs.createdAt, todayStart));

  const seq = (Number(countResult[0]?.value ?? 0) + 1)
    .toString()
    .padStart(3, "0");

  return `NCPT-${year}-${day}-${month}-${seq}`;
}

/**
 * Generate a simple RFQ number without DB query (for offline/fallback).
 */
export function generateRFQNumberSimple(): string {
  const now = new Date();
  const year = now.getFullYear().toString().slice(-2);
  const day = now.getDate().toString().padStart(2, "0");
  const month = (now.getMonth() + 1).toString().padStart(2, "0");
  const random = Math.floor(Math.random() * 1000)
    .toString()
    .padStart(3, "0");

  return `NCPT-${year}-${day}-${month}-${random}`;
}
