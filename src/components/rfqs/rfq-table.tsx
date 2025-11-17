"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Trash2,
  UserPlus,
  CheckSquare,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonRow } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface RfqRow {
  readonly id: string;
  readonly rfqNumber: string;
  readonly partName: string;
  readonly client: string;
  readonly status: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly material: string;
  readonly assignee: string;
  readonly costEstimate: number | null;
  readonly ageHours: number;
  readonly createdAt: string;
  readonly slaHoursRemaining: number;
}

type SortField = "age" | "cost" | "priority" | "createdAt";
type SortDirection = "asc" | "desc";

interface RfqTableProps {
  readonly data: readonly RfqRow[];
  readonly isLoading?: boolean;
  readonly isAdmin?: boolean;
}

/* ── Priority Ordering ─────────────────────────────────────────────────── */

const PRIORITY_ORDER: Record<string, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const PRIORITY_VARIANT: Record<string, "red" | "yellow" | "blue" | "gray"> = {
  critical: "red",
  high: "yellow",
  medium: "blue",
  low: "gray",
};

const STATUS_VARIANT: Record<string, "green" | "yellow" | "red" | "blue" | "purple" | "gray"> = {
  "Pending Client Input": "blue",
  "Marketing Review": "yellow",
  "QNPD Quotation": "purple",
  "Admin Review": "yellow",
  "Completed": "green",
  "Rejected": "red",
};

/* ── Component ─────────────────────────────────────────────────────────── */

export function RfqTable({ data, isLoading = false, isAdmin = false }: RfqTableProps) {
  const [sortField, setSortField] = React.useState<SortField>("createdAt");
  const [sortDirection, setSortDirection] = React.useState<SortDirection>("desc");
  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<string>>(new Set());

  const handleSort = React.useCallback(
    (field: SortField) => {
      if (sortField === field) {
        setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setSortField(field);
        setSortDirection("desc");
      }
    },
    [sortField]
  );

  const sortedData = React.useMemo(() => {
    const sorted = [...data].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case "age":
          comparison = a.ageHours - b.ageHours;
          break;
        case "cost":
          comparison = (a.costEstimate ?? 0) - (b.costEstimate ?? 0);
          break;
        case "priority":
          comparison = (PRIORITY_ORDER[a.priority] ?? 3) - (PRIORITY_ORDER[b.priority] ?? 3);
          break;
        case "createdAt":
          comparison = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
          break;
      }
      return sortDirection === "asc" ? comparison : -comparison;
    });
    return sorted;
  }, [data, sortField, sortDirection]);

  const handleToggleSelect = React.useCallback(
    (id: string) => {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
        } else {
          next.add(id);
        }
        return next;
      });
    },
    []
  );

  const handleToggleAll = React.useCallback(() => {
    setSelectedIds((prev) => {
      if (prev.size === data.length) {
        return new Set();
      }
      return new Set(data.map((r) => r.id));
    });
  }, [data]);

  if (isLoading) {
    return (
      <div className="space-y-1">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonRow key={i} />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-bg-surface mb-3">
          <CheckSquare className="h-6 w-6 text-muted" />
        </div>
        <p className="text-sm font-medium text-foreground">No RFQs found</p>
        <p className="mt-1 text-xs text-muted">
          Try adjusting your search or filter criteria
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Bulk Actions (Admin Only) — hidden on mobile */}
      {isAdmin && selectedIds.size > 0 ? (
        <div className="hidden md:flex items-center gap-3 rounded-lg border border-accent/30 bg-accent/5 px-4 py-2 animate-slide-in-top">
          <span className="text-sm text-foreground font-medium">
            {selectedIds.size} selected
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="secondary" size="sm" className="gap-1.5">
              <UserPlus className="h-3.5 w-3.5" />
              Reassign
            </Button>
            <Button variant="destructive" size="sm" className="gap-1.5">
              <Trash2 className="h-3.5 w-3.5" />
              Archive
            </Button>
          </div>
        </div>
      ) : null}

      {/* ── Mobile Card View (below md) ──────────────────────────────────── */}
      <div className="flex flex-col gap-3 md:hidden">
        {sortedData.map((row) => (
          <Link
            key={row.id}
            href={`/rfqs/${row.id}`}
            className={cn(
              "block rounded-lg border border-[var(--border)] bg-bg-elevated",
              "p-4 transition-all duration-200 ease-out",
              "active:scale-[0.98] active:bg-bg-surface/50",
              "hover:border-[var(--border-hover)] hover:shadow-md"
            )}
          >
            {/* Top row: RFQ number + Priority */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-mono text-accent">
                {row.rfqNumber}
              </span>
              <Badge variant={PRIORITY_VARIANT[row.priority] ?? "gray"} size="sm">
                {row.priority.charAt(0).toUpperCase() + row.priority.slice(1)}
              </Badge>
            </div>

            {/* Part name */}
            <p className="text-sm font-medium text-foreground truncate mb-2">
              {row.partName}
            </p>

            {/* Bottom row: Status + SLA */}
            <div className="flex items-center justify-between gap-2">
              <Badge variant={STATUS_VARIANT[row.status] ?? "gray"} size="sm" dot>
                {row.status}
              </Badge>
              <SlaIndicator hoursRemaining={row.slaHoursRemaining} />
            </div>
          </Link>
        ))}
      </div>

      {/* ── Desktop Table View (md and above) ────────────────────────────── */}
      <div className="hidden md:block overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="w-full">
          <thead>
            <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
              {isAdmin ? (
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    checked={selectedIds.size === data.length && data.length > 0}
                    onChange={handleToggleAll}
                    className="rounded border-[var(--border)] bg-bg-secondary accent-accent"
                  />
                </th>
              ) : null}
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                RFQ ID
              </th>
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                Part / Client
              </th>
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                Status
              </th>
              <SortableHeader
                label="Priority"
                field="priority"
                currentField={sortField}
                direction={sortDirection}
                onSort={handleSort}
              />
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                Material
              </th>
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                Assignee
              </th>
              <SortableHeader
                label="Cost"
                field="cost"
                currentField={sortField}
                direction={sortDirection}
                onSort={handleSort}
              />
              <SortableHeader
                label="Age"
                field="age"
                currentField={sortField}
                direction={sortDirection}
                onSort={handleSort}
              />
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                SLA
              </th>
              <th className="w-10 px-3 py-3" />
            </tr>
          </thead>
          <tbody>
            {sortedData.map((row) => (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-[var(--border)] last:border-0",
                  "transition-colors duration-200",
                  "hover:bg-bg-surface/50",
                  selectedIds.has(row.id) ? "bg-accent/5" : ""
                )}
              >
                {isAdmin ? (
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(row.id)}
                      onChange={() => handleToggleSelect(row.id)}
                      className="rounded border-[var(--border)] bg-bg-secondary accent-accent"
                    />
                  </td>
                ) : null}
                <td className="px-3 py-3">
                  <Link
                    href={`/rfqs/${row.id}`}
                    className="text-xs font-mono text-accent hover:text-accent-hover transition-colors"
                  >
                    {row.rfqNumber}
                  </Link>
                </td>
                <td className="px-3 py-3 max-w-[200px]">
                  <p className="text-sm font-medium text-foreground truncate">{row.partName}</p>
                  <p className="text-xs text-muted truncate">{row.client}</p>
                </td>
                <td className="px-3 py-3">
                  <Badge variant={STATUS_VARIANT[row.status] ?? "gray"} size="sm" dot>
                    {row.status}
                  </Badge>
                </td>
                <td className="px-3 py-3">
                  <Badge variant={PRIORITY_VARIANT[row.priority] ?? "gray"} size="sm">
                    {row.priority.charAt(0).toUpperCase() + row.priority.slice(1)}
                  </Badge>
                </td>
                <td className="px-3 py-3">
                  <span className="text-xs text-secondary">{row.material}</span>
                </td>
                <td className="px-3 py-3">
                  <div className="flex items-center gap-2">
                    <UserAvatar name={row.assignee} size="xs" />
                    <span className="text-xs text-secondary">{row.assignee}</span>
                  </div>
                </td>
                <td className="px-3 py-3 text-right">
                  {row.costEstimate != null ? (
                    <span className="text-sm font-mono text-foreground">
                      ${row.costEstimate.toLocaleString()}
                    </span>
                  ) : (
                    <span className="text-xs text-muted">--</span>
                  )}
                </td>
                <td className="px-3 py-3 text-right">
                  <span className="text-xs font-mono text-secondary">
                    {row.ageHours < 24
                      ? `${row.ageHours.toFixed(0)}h`
                      : `${Math.floor(row.ageHours / 24)}d`}
                  </span>
                </td>
                <td className="px-3 py-3">
                  <SlaIndicator hoursRemaining={row.slaHoursRemaining} />
                </td>
                <td className="px-3 py-3">
                  <Link
                    href={`/rfqs/${row.id}`}
                    className="text-muted hover:text-foreground transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Sortable Header ───────────────────────────────────────────────────── */

interface SortableHeaderProps {
  readonly label: string;
  readonly field: SortField;
  readonly currentField: SortField;
  readonly direction: SortDirection;
  readonly onSort: (field: SortField) => void;
}

function SortableHeader({ label, field, currentField, direction, onSort }: SortableHeaderProps) {
  const isActive = field === currentField;
  return (
    <th className="px-3 py-3">
      <button
        type="button"
        className={cn(
          "flex items-center gap-1 text-xs font-medium uppercase tracking-wider transition-colors",
          isActive ? "text-accent" : "text-muted hover:text-secondary"
        )}
        onClick={() => onSort(field)}
      >
        {label}
        {isActive ? (
          direction === "asc" ? (
            <ArrowUp className="h-3 w-3" />
          ) : (
            <ArrowDown className="h-3 w-3" />
          )
        ) : (
          <ArrowUpDown className="h-3 w-3 opacity-40" />
        )}
      </button>
    </th>
  );
}

/* ── SLA Indicator ─────────────────────────────────────────────────────── */

function SlaIndicator({ hoursRemaining }: { readonly hoursRemaining: number }) {
  const isBreached = hoursRemaining <= 0;
  const isUrgent = hoursRemaining > 0 && hoursRemaining < 6;

  return (
    <Badge
      variant={isBreached ? "red" : isUrgent ? "yellow" : "gray"}
      size="sm"
    >
      {isBreached
        ? `${Math.abs(hoursRemaining).toFixed(0)}h over`
        : hoursRemaining < 24
        ? `${hoursRemaining.toFixed(0)}h`
        : `${Math.floor(hoursRemaining / 24)}d`}
    </Badge>
  );
}
