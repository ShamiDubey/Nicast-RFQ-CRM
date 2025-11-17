"use client";

import * as React from "react";
import { Clock, AlertTriangle, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface KanbanCardData {
  readonly id: string;
  readonly rfqNumber: string;
  readonly partName: string;
  readonly client: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly slaHoursRemaining: number;
  readonly assignee: string;
  readonly material?: string;
  readonly quantity?: number;
}

interface KanbanCardProps {
  readonly card: KanbanCardData;
  readonly onClick?: (card: KanbanCardData) => void;
}

/* ── Priority Config ───────────────────────────────────────────────────── */

const PRIORITY_CONFIG = {
  critical: { color: "bg-error", label: "Critical" },
  high: { color: "bg-warning", label: "High" },
  medium: { color: "bg-info", label: "Medium" },
  low: { color: "bg-muted", label: "Low" },
} as const;

/* ── Component ─────────────────────────────────────────────────────────── */

export function KanbanCard({ card, onClick }: KanbanCardProps) {
  const priorityConfig = PRIORITY_CONFIG[card.priority];
  const isUrgent = card.slaHoursRemaining < 6;
  const isBreached = card.slaHoursRemaining <= 0;

  const handleClick = React.useCallback(() => {
    onClick?.(card);
  }, [card, onClick]);

  const handleKeyDown = React.useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick?.(card);
      }
    },
    [card, onClick]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        "group rounded-lg border bg-bg-secondary p-3",
        "transition-all duration-200 ease-out cursor-pointer",
        "hover:border-[var(--border-hover)] hover:shadow-md hover:bg-bg-elevated",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isBreached
          ? "border-error/40 shadow-[0_0_12px_rgba(239,68,68,0.08)]"
          : isUrgent
          ? "border-warning/30"
          : "border-[var(--border)]"
      )}
    >
      {/* Header: ID + Priority Dot */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-mono text-muted">{card.rfqNumber}</span>
        <div className="flex items-center gap-1.5">
          <span
            className={cn("h-2 w-2 rounded-full shrink-0", priorityConfig.color)}
            title={priorityConfig.label}
          />
        </div>
      </div>

      {/* Part Name */}
      <p className="mt-1.5 text-sm font-medium text-foreground leading-snug line-clamp-2">
        {card.partName}
      </p>

      {/* Client */}
      <p className="mt-1 text-xs text-secondary truncate">{card.client}</p>

      {/* Footer: SLA Countdown + Assignee */}
      <div className="mt-3 flex items-center justify-between gap-2">
        <SlaCountdown hoursRemaining={card.slaHoursRemaining} />
        <div className="flex items-center gap-1 text-xs text-muted truncate">
          <User className="h-3 w-3 shrink-0" />
          <span className="truncate">{card.assignee}</span>
        </div>
      </div>
    </div>
  );
}

/* ── SLA Countdown Badge ───────────────────────────────────────────────── */

function SlaCountdown({ hoursRemaining }: { readonly hoursRemaining: number }) {
  const isBreached = hoursRemaining <= 0;
  const isUrgent = hoursRemaining > 0 && hoursRemaining < 6;

  const displayValue = isBreached
    ? `${Math.abs(hoursRemaining).toFixed(1)}h over`
    : hoursRemaining < 24
    ? `${hoursRemaining.toFixed(1)}h left`
    : `${Math.floor(hoursRemaining / 24)}d ${Math.floor(hoursRemaining % 24)}h`;

  const variant = isBreached ? "red" : isUrgent ? "yellow" : "gray";

  return (
    <Badge variant={variant} size="sm" className="gap-1">
      {isBreached ? (
        <AlertTriangle className="h-3 w-3" />
      ) : (
        <Clock className="h-3 w-3" />
      )}
      {displayValue}
    </Badge>
  );
}
