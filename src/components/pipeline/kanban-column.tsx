"use client";

import * as React from "react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { KanbanCard, type KanbanCardData } from "@/components/pipeline/kanban-card";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface KanbanColumnData {
  readonly id: string;
  readonly title: string;
  readonly color: string;
  readonly badgeVariant: "green" | "yellow" | "red" | "blue" | "purple" | "gray";
  readonly cards: readonly KanbanCardData[];
}

interface KanbanColumnProps {
  readonly column: KanbanColumnData;
  readonly onCardClick?: (card: KanbanCardData) => void;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function KanbanColumn({ column, onCardClick }: KanbanColumnProps) {
  return (
    <div className="flex w-full flex-col rounded-lg border border-[var(--border)] bg-bg-primary/50 lg:w-auto lg:flex-1">
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: column.color }}
          />
          <h3 className="text-sm font-medium text-foreground truncate">
            {column.title}
          </h3>
        </div>
        <Badge variant={column.badgeVariant} size="sm">
          {column.cards.length}
        </Badge>
      </div>

      {/* Cards */}
      <ScrollArea className="flex-1">
        <div className="flex flex-col gap-2 p-2" style={{ minHeight: 120 }}>
          {column.cards.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <p className="text-xs text-muted">No RFQs in this stage</p>
            </div>
          ) : (
            column.cards.map((card) => (
              <KanbanCard key={card.id} card={card} onClick={onCardClick} />
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
