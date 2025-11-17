import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// ── Redis Client ─────────────────────────────────────────────────────────────

const isUpstashConfigured =
  !!process.env.UPSTASH_REDIS_REST_URL && !!process.env.UPSTASH_REDIS_REST_TOKEN;

function createRedis(): Redis | null {
  if (!isUpstashConfigured) {
    return null;
  }
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
}

// ── Rate Limiters ────────────────────────────────────────────────────────────

const redis = createRedis();

/**
 * Standard user rate limiter: 100 requests per 60-second sliding window.
 * Returns null if Upstash is not configured — rate limiting will be skipped.
 */
export const userRateLimit: Ratelimit | null = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(100, "60 s"),
      analytics: true,
      prefix: "ratelimit:user",
    })
  : null;

/**
 * AI endpoint rate limiter: 20 requests per 60-second sliding window.
 */
export const aiRateLimit: Ratelimit | null = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, "60 s"),
      analytics: true,
      prefix: "ratelimit:ai",
    })
  : null;

// ── Rate Limit Result ────────────────────────────────────────────────────────

export interface RateLimitResult {
  readonly success: boolean;
  readonly limit: number;
  readonly remaining: number;
  readonly reset: number;
}

/**
 * Check the rate limit for a given identifier.
 * If Upstash is not configured, always allows the request (dev mode).
 */
export async function checkRateLimit(
  identifier: string,
  limiter: Ratelimit | null = userRateLimit,
): Promise<RateLimitResult> {
  // No rate limiter configured — allow all requests (local dev)
  if (!limiter) {
    return Object.freeze({
      success: true,
      limit: 100,
      remaining: 100,
      reset: Date.now() + 60_000,
    });
  }

  const result = await limiter.limit(identifier);
  return Object.freeze({
    success: result.success,
    limit: result.limit,
    remaining: result.remaining,
    reset: result.reset,
  });
}
