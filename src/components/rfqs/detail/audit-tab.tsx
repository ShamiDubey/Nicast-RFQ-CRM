"use client";

import * as React from "react";
import {
  Shield,
  Eye,
  Edit3,
  Trash2,
  UserPlus,
  Lock,
  Download,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface AuditEntry {
  readonly id: string;
  readonly action:
    | "view"
    | "edit"
    | "delete"
    | "assign"
    | "status_change"
    | "permission_change"
    | "export"
    | "config_change";
  readonly actor: string;
  readonly actorRole: string;
  readonly timestamp: string;
  readonly ipAddress: string;
  readonly details: string;
  readonly fieldChanges?: readonly {
    readonly field: string;
    readonly oldValue: string;
    readonly newValue: string;
  }[];
}

interface AuditTabProps {
  readonly entries: readonly AuditEntry[];
  readonly isAuthorized: boolean;
}

/* ── Action Config ─────────────────────────────────────────────────────── */

const ACTION_CONFIG: Record<
  AuditEntry["action"],
  { readonly icon: React.ElementType; readonly color: string; readonly label: string }
> = {
  view: { icon: Eye, color: "text-muted", label: "Viewed" },
  edit: { icon: Edit3, color: "text-info", label: "Edited" },
  delete: { icon: Trash2, color: "text-error", label: "Deleted" },
  assign: { icon: UserPlus, color: "text-accent", label: "Assigned" },
  status_change: { icon: Settings, color: "text-warning", label: "Status Changed" },
  permission_change: { icon: Lock, color: "text-warning", label: "Permission Changed" },
  export: { icon: Download, color: "text-success", label: "Exported" },
  config_change: { icon: Settings, color: "text-accent", label: "Config Changed" },
};

/* ── Component ─────────────────────────────────────────────────────────── */

export function AuditTab({ entries, isAuthorized }: AuditTabProps) {
  const [filterAction, setFilterAction] = React.useState<string>("all");

  if (!isAuthorized) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error/10 mb-3">
          <Lock className="h-6 w-6 text-error" />
        </div>
        <p className="text-sm font-medium text-foreground">Access Restricted</p>
        <p className="mt-1 text-xs text-muted max-w-sm">
          Audit logs are only accessible to Admin and Super Admin users.
          Contact your administrator if you need access.
        </p>
      </div>
    );
  }

  const filteredEntries =
    filterAction === "all"
      ? entries
      : entries.filter((e) => e.action === filterAction);

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="h-4 w-4 text-accent" />
              <CardTitle>Audit Log</CardTitle>
              <Badge variant="gray" size="sm">{entries.length} entries</Badge>
            </div>
            <Button variant="secondary" size="sm" className="gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Export Log
            </Button>
          </div>
          <CardDescription>
            Complete record of all actions taken on this RFQ
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            <FilterChip
              label="All"
              active={filterAction === "all"}
              onClick={() => setFilterAction("all")}
            />
            <FilterChip
              label="Views"
              active={filterAction === "view"}
              onClick={() => setFilterAction("view")}
            />
            <FilterChip
              label="Edits"
              active={filterAction === "edit"}
              onClick={() => setFilterAction("edit")}
            />
            <FilterChip
              label="Status"
              active={filterAction === "status_change"}
              onClick={() => setFilterAction("status_change")}
            />
            <FilterChip
              label="Assigns"
              active={filterAction === "assign"}
              onClick={() => setFilterAction("assign")}
            />
            <FilterChip
              label="Exports"
              active={filterAction === "export"}
              onClick={() => setFilterAction("export")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Log Entries */}
      {filteredEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm text-muted">No matching audit entries</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
                <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">
                  Time
                </th>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">
                  Action
                </th>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">
                  User
                </th>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">
                  Details
                </th>
                <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">
                  IP
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry) => {
                const config = ACTION_CONFIG[entry.action];
                const Icon = config.icon;

                return (
                  <React.Fragment key={entry.id}>
                    <tr className="border-b border-[var(--border)] last:border-0 hover:bg-bg-surface/30 transition-colors">
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="text-xs font-mono text-muted">
                          {new Date(entry.timestamp).toLocaleDateString("en-IL", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            second: "2-digit",
                          })}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <Icon className={cn("h-3.5 w-3.5", config.color)} />
                          <span className="text-xs font-medium text-foreground">{config.label}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <UserAvatar name={entry.actor} size="xs" />
                          <div>
                            <p className="text-xs text-foreground">{entry.actor}</p>
                            <p className="text-2xs text-muted capitalize">{entry.actorRole.replace(/_/g, " ")}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 max-w-[300px]">
                        <p className="text-xs text-secondary truncate">{entry.details}</p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="text-xs font-mono text-muted">{entry.ipAddress}</span>
                      </td>
                    </tr>
                    {/* Field Changes Expansion */}
                    {entry.fieldChanges && entry.fieldChanges.length > 0 ? (
                      <tr className="border-b border-[var(--border)]">
                        <td colSpan={5} className="px-6 py-2 bg-bg-secondary/30">
                          <div className="flex flex-col gap-1">
                            {entry.fieldChanges.map((change, idx) => (
                              <div key={idx} className="flex items-center gap-2 text-xs">
                                <span className="text-muted font-medium w-24 shrink-0">{change.field}</span>
                                <span className="text-error/70 line-through">{change.oldValue}</span>
                                <span className="text-muted">-&gt;</span>
                                <span className="text-success">{change.newValue}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ── Filter Chip ───────────────────────────────────────────────────────── */

interface FilterChipProps {
  readonly label: string;
  readonly active: boolean;
  readonly onClick: () => void;
}

function FilterChip({ label, active, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-2.5 py-1 text-xs font-medium transition-all duration-200",
        active
          ? "bg-accent text-white"
          : "bg-bg-surface text-secondary hover:bg-bg-surface/80 hover:text-foreground"
      )}
    >
      {label}
    </button>
  );
}
