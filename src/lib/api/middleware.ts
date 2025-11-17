import { NextRequest, NextResponse } from "next/server";
import { type ZodSchema, ZodError } from "zod";
import { getAuthSession, type AuthSession } from "@/lib/auth/session";
import { checkRateLimit, userRateLimit, aiRateLimit } from "./rate-limit";
import { apiError } from "./response";
import type { Ratelimit } from "@upstash/ratelimit";

// ── Types ────────────────────────────────────────────────────────────────────

type UserRole =
  | "super_admin"
  | "admin"
  | "marketing_lead"
  | "marketing_member"
  | "qnpd_engineer"
  | "viewer";

export interface AuthenticatedRequest {
  readonly session: AuthSession;
  readonly request: NextRequest;
}

type RouteHandler = (
  req: NextRequest,
  ctx: { params: Record<string, string> },
) => Promise<NextResponse>;

type AuthenticatedHandler = (
  req: NextRequest,
  ctx: {
    params: Record<string, string>;
    session: AuthSession;
  },
) => Promise<NextResponse>;

// ── withAuth ─────────────────────────────────────────────────────────────────

/**
 * Wraps a route handler with authentication and role-based access control.
 * If allowedRoles is provided, the user must have one of those roles.
 */
export function withAuth(
  handler: AuthenticatedHandler,
  allowedRoles?: readonly UserRole[],
): RouteHandler {
  return async (req, ctx) => {
    const session = await getAuthSession();

    if (!session) {
      return apiError("Unauthorized: No active session", 401);
    }

    if (allowedRoles && allowedRoles.length > 0) {
      const userRole = session.user.role as UserRole;
      if (!allowedRoles.includes(userRole)) {
        return apiError(
          `Forbidden: Role '${userRole}' does not have access to this resource`,
          403,
        );
      }
    }

    return handler(req, { ...ctx, session });
  };
}

// ── withRateLimit ────────────────────────────────────────────────────────────

/**
 * Wraps a route handler with rate limiting.
 * Defaults to the standard user rate limiter (100 req/min).
 * Pass aiRateLimit for AI endpoints (20 req/min).
 */
export function withRateLimit(
  handler: RouteHandler,
  limiter: Ratelimit | null = userRateLimit,
): RouteHandler {
  return async (req, ctx) => {
    // Use user IP or forwarded IP as identifier
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "anonymous";

    const result = await checkRateLimit(ip, limiter);

    if (!result.success) {
      const response = apiError("Too Many Requests: Rate limit exceeded", 429);
      response.headers.set("X-RateLimit-Limit", String(result.limit));
      response.headers.set("X-RateLimit-Remaining", String(result.remaining));
      response.headers.set("X-RateLimit-Reset", String(result.reset));
      return response;
    }

    const response = await handler(req, ctx);
    response.headers.set("X-RateLimit-Limit", String(result.limit));
    response.headers.set("X-RateLimit-Remaining", String(result.remaining));
    response.headers.set("X-RateLimit-Reset", String(result.reset));
    return response;
  };
}

// ── withValidation ───────────────────────────────────────────────────────────

/**
 * Parses and validates the request JSON body against a Zod schema.
 * Returns { data, error } — if error is non-null, a 400 response is returned.
 */
export async function withValidation<T>(
  req: NextRequest,
  schema: ZodSchema<T>,
): Promise<{ data: T; error: null } | { data: null; error: NextResponse }> {
  let body: unknown;

  try {
    body = await req.json();
  } catch {
    return {
      data: null,
      error: apiError("Invalid JSON: Could not parse request body", 400),
    };
  }

  try {
    const data = schema.parse(body);
    return { data, error: null };
  } catch (err) {
    if (err instanceof ZodError) {
      const messages = err.errors.map(
        (e) => `${e.path.join(".")}: ${e.message}`,
      );
      return {
        data: null,
        error: apiError(`Validation failed: ${messages.join("; ")}`, 400),
      };
    }
    return {
      data: null,
      error: apiError("Validation failed: Unknown error", 400),
    };
  }
}

// ── Re-exports for convenience ───────────────────────────────────────────────

export { aiRateLimit, userRateLimit };
