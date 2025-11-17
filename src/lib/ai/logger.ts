import { db } from "@/lib/db";
import { aiModuleLogs } from "@/lib/db/schema";
import type { AiModule } from "@/lib/db/types";

// ── Types ─────────────────────────────────────────────────────────────────────
export interface AiLogEntry {
  readonly moduleName: AiModule;
  readonly rfqId: string | null;
  readonly input: Record<string, unknown>;
  readonly output: Record<string, unknown>;
  readonly model: string;
  readonly promptTokens?: number;
  readonly completionTokens?: number;
  readonly totalTokens?: number;
  readonly latencyMs: number;
  readonly isSuccess: boolean;
  readonly errorMessage?: string;
  readonly confidenceScore?: string;
  readonly triggeredBy?: string;
}

// ── Logger ────────────────────────────────────────────────────────────────────

/**
 * Logs an AI module call to the ai_module_logs table.
 * This function never throws — logging failures are caught and
 * reported to console.error to avoid disrupting the main flow.
 */
export async function logAICall(entry: AiLogEntry): Promise<void> {
  try {
    await db.insert(aiModuleLogs).values({
      module: entry.moduleName,
      rfqId: entry.rfqId ?? undefined,
      triggeredBy: entry.triggeredBy ?? undefined,
      modelName: entry.model,
      promptTokens: entry.promptTokens ?? null,
      completionTokens: entry.completionTokens ?? null,
      totalTokens: entry.totalTokens ?? null,
      latencyMs: entry.latencyMs,
      inputPayload: entry.input,
      outputPayload: entry.output,
      isSuccess: entry.isSuccess,
      errorMessage: entry.errorMessage ?? null,
      confidenceScore: entry.confidenceScore ?? null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : String(error);
    console.error(
      `[AI Logger] Failed to write log for module "${entry.moduleName}": ${message}`
    );
  }
}

// ── Timing helper ─────────────────────────────────────────────────────────────

/**
 * Returns elapsed milliseconds since the given start time.
 */
export function elapsed(startMs: number): number {
  return Math.round(Date.now() - startMs);
}
