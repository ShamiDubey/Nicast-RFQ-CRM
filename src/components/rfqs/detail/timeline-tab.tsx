"use client";

import * as React from "react";
import {
  Mail,
  UserCheck,
  MessageSquare,
  Clock,
  CheckCircle2,
  AlertTriangle,
  DollarSign,
  Send,
  Cpu,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface TimelineEvent {
  readonly id: string;
  readonly type:
    | "email_received"
    | "assigned"
    | "status_change"
    | "comment"
    | "cost_submitted"
    | "cost_approved"
    | "cost_rejected"
    | "ai_analysis"
    | "sla_warning"
    | "sla_breach"
    | "quote_sent"
    | "completed"
    | "rejected";
  readonly title: string;
  readonly description: string;
  readonly actor: string;
  readonly timestamp: string;
  readonly metadata?: Record<string, string>;
}

interface TimelineTabProps {
  readonly events: readonly TimelineEvent[];
}

/* ── Event Config ──────────────────────────────────────────────────────── */

const EVENT_CONFIG: Record<
  TimelineEvent["type"],
  { readonly icon: React.ElementType; readonly color: string; readonly bgColor: string }
> = {
  email_received: { icon: Mail, color: "text-info", bgColor: "bg-info/10" },
  assigned: { icon: UserCheck, color: "text-accent", bgColor: "bg-accent/10" },
  status_change: { icon: Clock, color: "text-warning", bgColor: "bg-warning/10" },
  comment: { icon: MessageSquare, color: "text-secondary", bgColor: "bg-bg-surface" },
  cost_submitted: { icon: DollarSign, color: "text-accent", bgColor: "bg-accent/10" },
  cost_approved: { icon: CheckCircle2, color: "text-success", bgColor: "bg-success/10" },
  cost_rejected: { icon: XCircle, color: "text-error", bgColor: "bg-error/10" },
  ai_analysis: { icon: Cpu, color: "text-accent", bgColor: "bg-accent/10" },
  sla_warning: { icon: AlertTriangle, color: "text-warning", bgColor: "bg-warning/10" },
  sla_breach: { icon: AlertTriangle, color: "text-error", bgColor: "bg-error/10" },
  quote_sent: { icon: Send, color: "text-success", bgColor: "bg-success/10" },
  completed: { icon: CheckCircle2, color: "text-success", bgColor: "bg-success/10" },
  rejected: { icon: XCircle, color: "text-error", bgColor: "bg-error/10" },
};

/* ── Component ─────────────────────────────────────────────────────────── */

export function TimelineTab({ events }: TimelineTabProps) {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Clock className="h-8 w-8 text-muted mb-3" />
        <p className="text-sm font-medium text-foreground">No events yet</p>
        <p className="mt-1 text-xs text-muted">
          Timeline events will appear here as the RFQ progresses
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-5 top-0 bottom-0 w-px bg-[var(--border)]" />

      <div className="flex flex-col gap-0">
        {events.map((event) => {
          const config = EVENT_CONFIG[event.type];
          const Icon = config.icon;

          return (
            <div key={event.id} className="relative flex gap-4 pb-6 last:pb-0">
              {/* Icon */}
              <div
                className={cn(
                  "relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full",
                  config.bgColor,
                  "border border-[var(--border)]"
                )}
              >
                <Icon className={cn("h-4 w-4", config.color)} />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0 pt-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {event.title}
                    </p>
                    <p className="mt-0.5 text-xs text-secondary leading-relaxed">
                      {event.description}
                    </p>
                  </div>
                  <time className="shrink-0 text-xs text-muted whitespace-nowrap">
                    {formatTimestamp(event.timestamp)}
                  </time>
                </div>

                {/* Actor */}
                <div className="mt-2 flex items-center gap-2">
                  <UserAvatar name={event.actor} size="xs" />
                  <span className="text-xs text-muted">{event.actor}</span>
                </div>

                {/* Metadata */}
                {event.metadata ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {Object.entries(event.metadata).map(([key, value]) => (
                      <Badge key={key} variant="gray" size="sm">
                        {key}: {value}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  if (diffHours < 1) return `${Math.floor(diffMs / (1000 * 60))}m ago`;
  if (diffHours < 24) return `${Math.floor(diffHours)}h ago`;
  if (diffHours < 48) return "Yesterday";

  return date.toLocaleDateString("en-IL", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
