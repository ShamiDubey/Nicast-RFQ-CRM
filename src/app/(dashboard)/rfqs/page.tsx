"use client";

import * as React from "react";
import { ListChecks, Download, Plus, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RfqFilters, type RfqFilterValues } from "@/components/rfqs/rfq-filters";
import { RfqTable, type RfqRow } from "@/components/rfqs/rfq-table";
import { apiGet } from "@/lib/api-client";

/* ── Status Mapping ───────────────────────────────────────────────────── */

/** Map display names (used in filters UI) to API enum values (snake_case). */
const STATUS_DISPLAY_TO_API: Readonly<Record<string, string>> = {
  "Pending Client Input": "pending_client_input",
  "Marketing Review": "marketing_review",
  "QNPD Quotation": "qnpd_quotation",
  "Admin Review": "admin_review",
  "Completed": "completed",
  "Rejected": "rejected",
};

/** Map API enum values back to display names. */
const STATUS_API_TO_DISPLAY: Readonly<Record<string, string>> = {
  email_received: "Email Received",
  parsing: "Parsing",
  pending_client_input: "Pending Client Input",
  marketing_review: "Marketing Review",
  qnpd_quotation: "QNPD Quotation",
  admin_review: "Admin Review",
  changes_requested: "Changes Requested",
  completed: "Completed",
  rejected: "Rejected",
  on_hold: "On Hold",
};

/* ── API Row Type ─────────────────────────────────────────────────────── */

interface ApiRfqRow {
  readonly id: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly status: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly clientId: string;
  readonly clientName: string | null;
  readonly assignedTo: string | null;
  readonly assigneeName: string | null;
  readonly totalParts: number | null;
  readonly estimatedValue: string | null;
  readonly finalQuotedValue: string | null;
  readonly slaDeadline: string | null;
  readonly slaBreached: boolean;
  readonly tags: string[] | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/* ── Transform Helpers ────────────────────────────────────────────────── */

function computeAgeHours(createdAt: string): number {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return Math.max(0, (now - created) / (1000 * 60 * 60));
}

function computeSlaHoursRemaining(slaDeadline: string | null): number {
  if (!slaDeadline) return 999; // No deadline — show as plenty of time
  const deadline = new Date(slaDeadline).getTime();
  const now = Date.now();
  return (deadline - now) / (1000 * 60 * 60);
}

function mapApiRowToRfqRow(row: ApiRfqRow): RfqRow {
  return {
    id: row.id,
    rfqNumber: row.rfqNumber,
    partName: row.subject,
    client: row.clientName ?? "Unknown Client",
    status: STATUS_API_TO_DISPLAY[row.status] ?? row.status,
    priority: row.priority,
    material: "--", // Not returned by the list endpoint
    assignee: row.assigneeName ?? "Unassigned",
    costEstimate: row.estimatedValue ? parseFloat(row.estimatedValue) : null,
    ageHours: computeAgeHours(row.createdAt),
    createdAt: row.createdAt,
    slaHoursRemaining: computeSlaHoursRemaining(row.slaDeadline),
  };
}

/* ── Initial Filter State ─────────────────────────────────────────────── */

const INITIAL_FILTERS: RfqFilterValues = {
  search: "",
  status: "All",
  client: "All",
  material: "All",
  assignedUser: "All",
  priority: "All",
  dateFrom: "",
  dateTo: "",
};

const DEFAULT_PAGE_SIZE = 20;

/* ── Page Component ───────────────────────────────────────────────────── */

export default function RfqLibraryPage() {
  const [filters, setFilters] = React.useState<RfqFilterValues>(INITIAL_FILTERS);
  const [rfqs, setRfqs] = React.useState<readonly RfqRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Pagination state
  const [page, setPage] = React.useState(1);
  const [totalCount, setTotalCount] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);

  // Debounced search to avoid firing on every keystroke
  const [debouncedSearch, setDebouncedSearch] = React.useState(filters.search);

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.search]);

  // Reset to page 1 when filters change
  React.useEffect(() => {
    setPage(1);
  }, [
    debouncedSearch,
    filters.status,
    filters.priority,
    filters.client,
    filters.material,
    filters.assignedUser,
    filters.dateFrom,
    filters.dateTo,
  ]);

  // Fetch RFQs from API
  React.useEffect(() => {
    let cancelled = false;

    async function fetchRfqs() {
      setIsLoading(true);
      setError(null);

      try {
        // Build query params — only include non-default values
        const params: Record<string, string | number | boolean | undefined> = {
          page,
          limit: DEFAULT_PAGE_SIZE,
        };

        if (debouncedSearch) {
          params.search = debouncedSearch;
        }

        if (filters.status !== "All") {
          const apiStatus = STATUS_DISPLAY_TO_API[filters.status];
          if (apiStatus) {
            params.status = apiStatus;
          }
        }

        if (filters.priority !== "All") {
          params.priority = filters.priority.toLowerCase();
        }

        if (filters.dateFrom) {
          params.dateFrom = new Date(filters.dateFrom).toISOString();
        }

        if (filters.dateTo) {
          params.dateTo = new Date(filters.dateTo).toISOString();
        }

        // Note: client and assignedUser filters require IDs.
        // The current filter UI uses display names, not UUIDs.
        // These are passed only if the API supports name-based lookup,
        // otherwise they are handled client-side below.

        const response = await apiGet<ApiRfqRow[]>("/api/rfqs", params);

        if (cancelled) return;

        if (response.success && response.data) {
          let rows = response.data.map(mapApiRowToRfqRow);

          // Client-side filtering for fields the API doesn't filter by name
          if (filters.client !== "All") {
            rows = rows.filter((r) => r.client === filters.client);
          }
          if (filters.assignedUser !== "All") {
            rows = rows.filter((r) => r.assignee === filters.assignedUser);
          }

          setRfqs(rows);
          setTotalCount(response.meta?.total ?? rows.length);
          setTotalPages(
            response.meta?.total
              ? Math.ceil(response.meta.total / DEFAULT_PAGE_SIZE)
              : 1,
          );
        } else {
          setRfqs([]);
          setTotalCount(0);
          setTotalPages(1);
        }
      } catch (err) {
        if (cancelled) return;
        const message = err instanceof Error ? err.message : "Failed to load RFQs";
        setError(message);
        setRfqs([]);
        setTotalCount(0);
        setTotalPages(1);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchRfqs();

    return () => {
      cancelled = true;
    };
  }, [
    page,
    debouncedSearch,
    filters.status,
    filters.priority,
    filters.client,
    filters.material,
    filters.assignedUser,
    filters.dateFrom,
    filters.dateTo,
  ]);

  const handlePreviousPage = React.useCallback(() => {
    setPage((prev) => Math.max(1, prev - 1));
  }, []);

  const handleNextPage = React.useCallback(() => {
    setPage((prev) => Math.min(totalPages, prev + 1));
  }, [totalPages]);

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <ListChecks className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              RFQ Library
            </h1>
            <p className="text-sm text-secondary">
              All requests for quotation across the pipeline
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" className="gap-1.5">
            <Download className="h-3.5 w-3.5" />
            Export
          </Button>
          <Button variant="primary" size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            New RFQ
          </Button>
        </div>
      </div>

      {/* Filters */}
      <RfqFilters filters={filters} onFilterChange={setFilters} />

      {/* Results Count */}
      <div className="flex items-center gap-2">
        <Badge variant="gray">
          {isLoading ? "Loading..." : `${totalCount} result${totalCount !== 1 ? "s" : ""}`}
        </Badge>
      </div>

      {/* Error State */}
      {error ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-red-500/20 bg-red-500/5 py-10 text-center">
          <p className="text-sm font-medium text-foreground">
            Failed to load RFQs
          </p>
          <p className="mt-1 text-xs text-muted">{error}</p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            onClick={() => { setError(null); setPage(1); }}
          >
            Retry
          </Button>
        </div>
      ) : null}

      {/* Table */}
      {!error ? (
        isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full rounded-lg" />
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full rounded-lg" />
            ))}
          </div>
        ) : (
          <RfqTable data={rfqs} isAdmin />
        )
      ) : null}

      {/* Pagination */}
      {!isLoading && !error && totalPages > 1 ? (
        <div className="flex items-center justify-between border-t border-[var(--border)] pt-4">
          <p className="text-xs text-muted">
            Page {page} of {totalPages} ({totalCount} total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="gap-1"
              disabled={page <= 1}
              onClick={handlePreviousPage}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="gap-1"
              disabled={page >= totalPages}
              onClick={handleNextPage}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
