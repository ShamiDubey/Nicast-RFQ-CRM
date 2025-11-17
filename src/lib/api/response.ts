import { NextResponse } from "next/server";

// ── Types ────────────────────────────────────────────────────────────────────

export interface ApiEnvelope<T> {
  readonly success: boolean;
  readonly data: T | null;
  readonly error: string | null;
  readonly meta: PaginationMeta | null;
}

export interface PaginationMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

// ── Helper Functions ─────────────────────────────────────────────────────────

/**
 * Return a successful JSON response with an optional HTTP status code.
 */
export function apiSuccess<T>(
  data: T,
  status: number = 200,
): NextResponse<ApiEnvelope<T>> {
  return NextResponse.json(
    { success: true, data, error: null, meta: null },
    { status },
  );
}

/**
 * Return an error JSON response.
 */
export function apiError(
  message: string,
  status: number = 400,
): NextResponse<ApiEnvelope<null>> {
  return NextResponse.json(
    { success: false, data: null, error: message, meta: null },
    { status },
  );
}

/**
 * Return a paginated JSON response with meta information.
 */
export function apiPaginated<T>(
  data: T,
  meta: PaginationMeta,
): NextResponse<ApiEnvelope<T>> {
  return NextResponse.json(
    { success: true, data, error: null, meta },
    { status: 200 },
  );
}

/**
 * Build a PaginationMeta object from total count, page, and limit.
 */
export function buildPaginationMeta(
  total: number,
  page: number,
  limit: number,
): PaginationMeta {
  return Object.freeze({
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
}
