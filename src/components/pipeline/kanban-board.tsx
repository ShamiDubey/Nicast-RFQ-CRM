"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { KanbanColumn, type KanbanColumnData } from "@/components/pipeline/kanban-column";
import type { KanbanCardData } from "@/components/pipeline/kanban-card";
import { apiGet } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/* ── Types ────────────────────────────────────────────────────────────────── */

interface RfqRow {
  readonly id: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly status: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly clientId: string | null;
  readonly clientName: string | null;
  readonly assignedTo: string | null;
  readonly assigneeName: string | null;
  readonly totalParts: number | null;
  readonly estimatedValue: string | null;
  readonly finalQuotedValue: string | null;
  readonly slaDeadline: string | null;
  readonly slaBreached: boolean | null;
  readonly tags: string[] | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/* ── Column Definitions ───────────────────────────────────────────────────── */

interface ColumnDefinition {
  readonly id: string;
  readonly title: string;
  readonly color: string;
  readonly badgeVariant: "green" | "yellow" | "red" | "blue" | "purple" | "gray";
  readonly statuses: readonly string[];
}

const COLUMN_DEFINITIONS: readonly ColumnDefinition[] = [
  {
    id: "pending-client",
    title: "Pending Client Input",
    color: "#3b82f6",
    badgeVariant: "blue",
    statuses: ["email_received", "parsing", "pending_client_input"],
  },
  {
    id: "marketing-review",
    title: "Marketing Review",
    color: "#f59e0b",
    badgeVariant: "yellow",
    statuses: ["marketing_review"],
  },
  {
    id: "qnpd-quotation",
    title: "QNPD Quotation",
    color: "#6366f1",
    badgeVariant: "purple",
    statuses: ["qnpd_quotation"],
  },
  {
    id: "admin-review",
    title: "Admin Review",
    color: "#818cf8",
    badgeVariant: "purple",
    statuses: ["admin_review", "changes_requested"],
  },
  {
    id: "completed",
    title: "Completed",
    color: "#22c55e",
    badgeVariant: "green",
    statuses: ["completed"],
  },
  {
    id: "rejected",
    title: "Rejected",
    color: "#ef4444",
    badgeVariant: "red",
    statuses: ["rejected", "on_hold"],
  },
] as const;

/* ── Mobile Tab Labels ────────────────────────────────────────────────────── */

const MOBILE_TAB_LABELS: readonly string[] = [
  "Pending",
  "Marketing",
  "QNPD",
  "Admin",
  "Completed",
  "Rejected",
] as const;

/* ── Helpers ──────────────────────────────────────────────────────────────── */

function computeSlaHoursRemaining(slaDeadline: string | null): number {
  if (!slaDeadline) return 72; // default generous time when no deadline set
  const deadlineMs = new Date(slaDeadline).getTime();
  const nowMs = Date.now();
  return (deadlineMs - nowMs) / (1000 * 60 * 60);
}

function mapRfqToCard(rfq: RfqRow): KanbanCardData {
  return {
    id: rfq.id,
    rfqNumber: rfq.rfqNumber,
    partName: rfq.subject,
    client: rfq.clientName ?? "Unknown Client",
    priority: rfq.priority,
    slaHoursRemaining: computeSlaHoursRemaining(rfq.slaDeadline),
    assignee: rfq.assigneeName ?? "Unassigned",
  };
}

function groupRfqsIntoColumns(rfqs: readonly RfqRow[]): readonly KanbanColumnData[] {
  return COLUMN_DEFINITIONS.map((col) => {
    const matchingRfqs = rfqs.filter((rfq) =>
      col.statuses.includes(rfq.status)
    );
    return {
      id: col.id,
      title: col.title,
      color: col.color,
      badgeVariant: col.badgeVariant,
      cards: matchingRfqs.map(mapRfqToCard),
    };
  });
}

/* ── Filter Options ───────────────────────────────────────────────────────── */

const ROLE_FILTERS = ["All", "Marketing", "QNPD", "Admin"] as const;

/* ── Loading Skeleton ─────────────────────────────────────────────────────── */

function KanbanSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar skeleton */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-4" />
          <div className="flex items-center gap-1">
            {ROLE_FILTERS.map((filter) => (
              <Skeleton key={filter} className="h-8 w-20 rounded-md" />
            ))}
          </div>
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>

      {/* Mobile skeleton — tab bar + single column */}
      <div className="lg:hidden">
        <div className="flex gap-2 overflow-x-auto pb-2 -mx-6 px-6">
          {COLUMN_DEFINITIONS.map((col) => (
            <Skeleton key={col.id} className="h-9 w-24 shrink-0 rounded-md" />
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-[var(--border)] bg-bg-secondary p-3 space-y-2"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-2 w-2 rounded-full" />
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-3 w-2/3" />
              <div className="flex items-center justify-between pt-1">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Desktop skeleton — 6-column grid */}
      <div className="hidden lg:block overflow-x-auto">
        <div className="grid grid-cols-6 gap-3">
          {COLUMN_DEFINITIONS.map((col) => (
            <div
              key={col.id}
              className="flex flex-col rounded-lg border border-[var(--border)] bg-bg-primary/50"
            >
              {/* Column header skeleton */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-2.5 w-2.5 rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-5 w-6 rounded-full" />
              </div>

              {/* Card skeletons */}
              <div className="flex flex-col gap-2 p-2" style={{ minHeight: 120 }}>
                {Array.from({ length: col.id === "marketing-review" ? 3 : 2 }).map(
                  (_, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-[var(--border)] bg-bg-secondary p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3 w-24" />
                        <Skeleton className="h-2 w-2 rounded-full" />
                      </div>
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-3 w-2/3" />
                      <div className="flex items-center justify-between pt-1">
                        <Skeleton className="h-5 w-16 rounded-full" />
                        <Skeleton className="h-3 w-20" />
                      </div>
                    </div>
                  )
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Error State ──────────────────────────────────────────────────────────── */

function KanbanError({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16">
      <AlertCircle className="h-10 w-10 text-error" />
      <div className="text-center">
        <p className="text-sm font-medium text-foreground">
          Failed to load pipeline
        </p>
        <p className="mt-1 text-xs text-muted">{message}</p>
      </div>
      <Button variant="ghost" size="sm" onClick={onRetry} className="gap-2">
        <RefreshCw className="h-4 w-4" />
        Retry
      </Button>
    </div>
  );
}

/* ── Component ────────────────────────────────────────────────────────────── */

export function KanbanBoard() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = React.useState<string>("All");
  const [activeColumnIndex, setActiveColumnIndex] = React.useState(0);
  const [columns, setColumns] = React.useState<readonly KanbanColumnData[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchRfqs = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiGet<readonly RfqRow[]>("/api/rfqs", {
        limit: 100,
      });

      if (!response.success || !response.data) {
        setError(response.error ?? "Failed to fetch RFQs");
        return;
      }

      const grouped = groupRfqsIntoColumns(response.data);
      setColumns(grouped);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchRfqs();
  }, [fetchRfqs]);

  const handleCardClick = React.useCallback(
    (card: KanbanCardData) => {
      router.push(`/rfqs/${card.id}`);
    },
    [router]
  );

  const filteredColumns = React.useMemo(() => {
    if (activeFilter === "All") return columns;

    return columns.map((col) => ({
      ...col,
      cards: col.cards.filter((_card) => {
        if (activeFilter === "Marketing") {
          return (
            col.id === "pending-client" || col.id === "marketing-review"
          );
        }
        if (activeFilter === "QNPD") {
          return col.id === "qnpd-quotation";
        }
        if (activeFilter === "Admin") {
          return col.id === "admin-review";
        }
        return true;
      }),
    }));
  }, [activeFilter, columns]);

  const totalCards = filteredColumns.reduce(
    (sum, col) => sum + col.cards.length,
    0
  );

  /* Clamp activeColumnIndex if filteredColumns changes */
  const safeColumnIndex = Math.min(
    activeColumnIndex,
    Math.max(filteredColumns.length - 1, 0)
  );
  const activeColumn = filteredColumns[safeColumnIndex] ?? null;

  if (isLoading) {
    return <KanbanSkeleton />;
  }

  if (error) {
    return <KanbanError message={error} onRetry={fetchRfqs} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Role Filters */}
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-muted" />
          <div className="flex items-center gap-1">
            {ROLE_FILTERS.map((filter) => (
              <Button
                key={filter}
                variant={activeFilter === filter ? "primary" : "ghost"}
                size="sm"
                onClick={() => setActiveFilter(filter)}
                className={cn(
                  activeFilter === filter ? "" : "text-secondary"
                )}
              >
                {filter}
              </Button>
            ))}
          </div>
        </div>

        <Badge variant="gray">
          {totalCards} RFQ{totalCards !== 1 ? "s" : ""}
        </Badge>
      </div>

      {/* ── Mobile View: Tab Bar + Single Column ─────────────────────────── */}
      <div className="lg:hidden flex flex-col gap-3">
        {/* Tab Bar */}
        <div className="overflow-x-auto -mx-6 px-6 scrollbar-none">
          <div className="flex gap-1 whitespace-nowrap pb-1">
            {filteredColumns.map((col, index) => {
              const isActive = index === safeColumnIndex;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setActiveColumnIndex(index)}
                  className={cn(
                    "relative shrink-0 px-3 py-2 text-sm font-medium rounded-t-md transition-colors duration-200",
                    "flex items-center gap-1.5",
                    isActive
                      ? "text-[var(--accent)] border-b-2 border-[var(--accent)]"
                      : "text-muted hover:text-foreground border-b-2 border-transparent"
                  )}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: col.color }}
                  />
                  {MOBILE_TAB_LABELS[index]}
                  <Badge variant={col.badgeVariant} size="sm" className="ml-1">
                    {col.cards.length}
                  </Badge>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Column Cards */}
        {activeColumn !== null && (
          <div className="flex flex-col gap-2 transition-opacity duration-200">
            {activeColumn.cards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-[var(--border)] bg-bg-primary/50 py-12 text-center">
                <p className="text-xs text-muted">No RFQs in this stage</p>
              </div>
            ) : (
              <KanbanColumn
                column={activeColumn}
                onCardClick={handleCardClick}
              />
            )}
          </div>
        )}
      </div>

      {/* ── Desktop View: Full 6-Column Board ────────────────────────────── */}
      <div className="hidden lg:block overflow-x-auto">
        <div className="grid grid-cols-6 gap-3">
          {filteredColumns.map((column) => (
            <KanbanColumn
              key={column.id}
              column={column}
              onCardClick={handleCardClick}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
