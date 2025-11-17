"use client";

import * as React from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Megaphone,
  Clock,
  AlertTriangle,
  Users,
  ShieldCheck,
  TrendingUp,
  Eye,
  RefreshCw,
  CheckCircle2,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { apiGet } from "@/lib/api-client";

/* -- API Response Type ---------------------------------------------------- */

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
  readonly aiConfidenceScore: string | null;
  readonly tags: string[] | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/* -- Derived Queue Item --------------------------------------------------- */

interface QueueItem {
  readonly id: string;
  readonly rfqNumber: string;
  readonly partName: string;
  readonly client: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly slaHoursRemaining: number;
  readonly receivedAt: string;
  readonly assignedTo: string | null;
  readonly assigneeName: string | null;
  readonly estimatedValue: string | null;
  readonly slaBreached: boolean;
  readonly aiSummary: string | null;
}

/* -- Helpers -------------------------------------------------------------- */

function computeSlaHoursRemaining(slaDeadline: string | null): number {
  if (!slaDeadline) return 999;
  const deadline = new Date(slaDeadline).getTime();
  return (deadline - Date.now()) / (1000 * 60 * 60);
}

function mapApiRowToQueueItem(row: ApiRfqRow): QueueItem {
  return {
    id: row.id,
    rfqNumber: row.rfqNumber,
    partName: row.subject,
    client: row.clientName ?? "Unknown Client",
    priority: row.priority,
    slaHoursRemaining: row.slaBreached
      ? -Math.abs(computeSlaHoursRemaining(row.slaDeadline))
      : computeSlaHoursRemaining(row.slaDeadline),
    assignedTo: row.assignedTo ?? null,
    receivedAt: row.createdAt,
    assigneeName: row.assigneeName,
    estimatedValue: row.estimatedValue,
    slaBreached: row.slaBreached,
    aiSummary: row.aiConfidenceScore
      ? `AI Confidence: ${Math.round(Number(row.aiConfidenceScore) * 100)}% — Feasibility assessment ready`
      : null,
  };
}

const PRIORITY_VARIANT: Record<string, "red" | "yellow" | "blue" | "gray"> = {
  critical: "red",
  high: "yellow",
  medium: "blue",
  low: "gray",
};

/* -- Static SLA compliance chart data (no API endpoint yet) --------------- */

const SLA_COMPLIANCE_DATA = [
  { week: "W47", compliance: 91 },
  { week: "W48", compliance: 94 },
  { week: "W49", compliance: 88 },
  { week: "W50", compliance: 96 },
  { week: "W51", compliance: 93 },
  { week: "W52", compliance: 95 },
];

/* -- Custom Recharts Tooltip ---------------------------------------------- */

function ChartTooltip({
  active,
  payload,
  label,
}: {
  readonly active?: boolean;
  readonly payload?: ReadonlyArray<{ readonly value: number }>;
  readonly label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-bg-elevated px-3 py-2 shadow-lg">
      <p className="text-xs text-muted">{label}</p>
      <p className="text-sm font-bold text-foreground">{payload[0]?.value ?? 0}%</p>
    </div>
  );
}

/* -- Page Component ------------------------------------------------------- */

export default function MarketingDashboardPage() {
  const { data: session } = useSession();
  const userId = (session?.user as { id?: string })?.id ?? "";
  const [myQueue, setMyQueue] = React.useState<readonly QueueItem[]>([]);
  const [teamQueue, setTeamQueue] = React.useState<readonly QueueItem[]>([]);
  const [recentCompleted, setRecentCompleted] = React.useState<readonly ApiRfqRow[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchQueues = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [response, completedRes] = await Promise.all([
        apiGet<readonly ApiRfqRow[]>("/api/rfqs", {
          status: "marketing_review",
          limit: 50,
        }),
        apiGet<readonly ApiRfqRow[]>("/api/rfqs", {
          status: "completed",
          limit: 10,
        }),
      ]);

      if (!response.success || !response.data) {
        setError(response.error ?? "Failed to load RFQs");
        setMyQueue([]);
        setTeamQueue([]);
        return;
      }

      const allItems = response.data.map(mapApiRowToQueueItem);

      // Split into "My Queue" (assigned to current user) and "Team Queue" (others)
      const myItems: QueueItem[] = [];
      const teamItems: QueueItem[] = [];

      for (const item of allItems) {
        if (!item.assigneeName || item.assignedTo === userId) {
          myItems.push(item);
        } else {
          teamItems.push(item);
        }
      }

      setMyQueue(myItems);
      setTeamQueue(teamItems);

      if (completedRes.success && completedRes.data) {
        setRecentCompleted(completedRes.data);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load marketing queue";
      setError(message);
      setMyQueue([]);
      setTeamQueue([]);
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  React.useEffect(() => {
    fetchQueues();
  }, [fetchQueues]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-[90px] rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[400px] rounded-lg" />
        <Skeleton className="h-[300px] rounded-lg" />
      </div>
    );
  }

  const breachedCount = myQueue.filter((q) => q.slaHoursRemaining <= 0).length;
  const urgentCount = myQueue.filter((q) => q.slaHoursRemaining > 0 && q.slaHoursRemaining < 6).length;
  const allItems = [...myQueue, ...teamQueue];
  const overallBreached = allItems.filter((q) => q.slaBreached).length;
  const compliancePercent =
    allItems.length > 0
      ? Math.round(((allItems.length - overallBreached) / allItems.length) * 100)
      : 100;

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-warning/10">
            <Megaphone className="h-5 w-5 text-warning" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Marketing Dashboard
            </h1>
            <p className="text-sm text-secondary">
              Your assigned RFQs and team performance overview
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={fetchQueues}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Error State */}
      {error ? (
        <Card className="border-error/30 bg-error/5">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-error shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-error">Failed to load queue</p>
                <p className="text-xs text-secondary mt-0.5">{error}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={fetchQueues}>
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* KPI Row */}
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info/10">
                <Clock className="h-4 w-4 text-info" />
              </div>
              <div>
                <p className="text-xs text-muted">My Queue</p>
                <p className="font-display text-xl font-bold text-foreground">{myQueue.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-error/10">
                <AlertTriangle className="h-4 w-4 text-error" />
              </div>
              <div>
                <p className="text-xs text-muted">Breached SLAs</p>
                <p className="font-display text-xl font-bold text-error">{breachedCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/10">
                <Clock className="h-4 w-4 text-warning" />
              </div>
              <div>
                <p className="text-xs text-muted">Near SLA</p>
                <p className="font-display text-xl font-bold text-warning">{urgentCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success/10">
                <ShieldCheck className="h-4 w-4 text-success" />
              </div>
              <div>
                <p className="text-xs text-muted">SLA Compliance</p>
                <p className="font-display text-xl font-bold text-success">{compliancePercent}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* My Queue */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>My Queue</CardTitle>
                  <CardDescription>RFQs assigned to you in Marketing Review</CardDescription>
                </div>
                <Badge variant="blue" size="sm">{myQueue.length} active</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {myQueue.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10 mb-3">
                    <ShieldCheck className="h-6 w-6 text-success" />
                  </div>
                  <p className="text-sm font-medium text-foreground">Queue is clear</p>
                  <p className="text-xs text-muted mt-1">No RFQs assigned to you right now</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {myQueue.map((item) => (
                    <QueueCard key={item.id} item={item} />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Team Queue (Lead Only) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-accent" />
                  <CardTitle>Team Queue</CardTitle>
                </div>
                <Badge variant="gray" size="sm">Lead View</Badge>
              </div>
              <CardDescription>Other team members' assigned RFQs</CardDescription>
            </CardHeader>
            <CardContent>
              {teamQueue.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <p className="text-sm text-muted">No other team RFQs in marketing review</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {teamQueue.map((item) => (
                    <QueueCard key={item.id} item={item} showAssignee />
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
          {/* Recently Completed */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <CardTitle>Recently Completed</CardTitle>
              </div>
              <CardDescription>RFQs that completed the full pipeline</CardDescription>
            </CardHeader>
            <CardContent>
              {recentCompleted.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <p className="text-sm text-muted">No completed RFQs yet</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {recentCompleted.map((rfq) => (
                    <Link
                      key={rfq.id}
                      href={`/rfqs/${rfq.id}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-bg-secondary/50 px-3 py-2.5 hover:border-[var(--border-hover)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{rfq.subject}</p>
                        <p className="text-xs text-muted">{rfq.rfqNumber} &middot; {rfq.clientName ?? "Unknown"}</p>
                      </div>
                      <Badge variant="green" size="sm">Completed</Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* SLA Compliance Chart */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-accent" />
              <CardTitle>SLA Compliance Trend</CardTitle>
            </div>
            <CardDescription>Weekly marketing review SLA compliance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SLA_COMPLIANCE_DATA}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="week" tick={{ fill: "#a0a0b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[80, 100]} tick={{ fill: "#6b6b82", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<ChartTooltip />} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                  <Bar dataKey="compliance" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Target Line Label */}
            <div className="mt-3 flex items-center justify-between text-xs">
              <span className="text-muted">Target: 90%</span>
              <span className="text-success font-medium">Current: {compliancePercent}%</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* -- Queue Card ----------------------------------------------------------- */

interface QueueCardProps {
  readonly item: QueueItem;
  readonly showAssignee?: boolean;
}

function QueueCard({ item, showAssignee = false }: QueueCardProps) {
  const isBreached = item.slaHoursRemaining <= 0;
  const isUrgent = item.slaHoursRemaining > 0 && item.slaHoursRemaining < 6;

  return (
    <div
      className={cn(
        "rounded-lg border p-4 transition-all duration-200",
        isBreached
          ? "border-error/30 bg-error/5 hover:border-error/50"
          : isUrgent
          ? "border-warning/30 bg-warning/5 hover:border-warning/50"
          : "border-[var(--border)] hover:border-[var(--border-hover)] hover:bg-bg-surface/30"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-muted">{item.rfqNumber}</span>
            <Badge variant={PRIORITY_VARIANT[item.priority] ?? "gray"} size="sm" dot>
              {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)}
            </Badge>
            <SlaCountdownBadge hours={item.slaHoursRemaining} />
          </div>
          <p className="mt-1.5 text-sm font-medium text-foreground">{item.partName}</p>
          <p className="text-xs text-secondary">{item.client}</p>

          {/* AI Summary or fallback */}
          {item.aiSummary ? (
            <div className="mt-2 rounded bg-accent/5 border border-accent/10 px-2.5 py-1.5">
              <p className="text-xs text-secondary leading-relaxed">
                <span className="text-accent font-medium">AI:</span> {item.aiSummary}
              </p>
            </div>
          ) : (
            <div className="mt-2 rounded bg-bg-secondary/50 border border-[var(--border)] px-2.5 py-1.5 flex items-center justify-between">
              <p className="text-xs text-muted">No AI analysis available</p>
              <Button variant="ghost" size="sm" className="h-6 text-xs text-accent px-2">
                Run Analysis
              </Button>
            </div>
          )}

          {/* Estimated value from API */}
          {item.estimatedValue ? (
            <div className="mt-1.5 text-xs text-muted">
              Est. value: <span className="font-mono text-accent">${Number(item.estimatedValue).toLocaleString()}</span>
            </div>
          ) : null}
        </div>

        <Link href={`/rfqs/${item.id}`}>
          <Button variant="ghost" size="icon-sm">
            <Eye className="h-4 w-4" />
          </Button>
        </Link>
      </div>

      {showAssignee ? (
        <div className="mt-2 flex items-center gap-2">
          <UserAvatar name={item.assigneeName ?? "Unassigned"} size="xs" />
          <span className="text-xs text-muted">{item.assigneeName ?? "Unassigned"}</span>
        </div>
      ) : null}
    </div>
  );
}

/* -- SLA Countdown Badge -------------------------------------------------- */

function SlaCountdownBadge({ hours }: { readonly hours: number }) {
  const isBreached = hours <= 0;
  const isUrgent = hours > 0 && hours < 6;

  const label = isBreached
    ? `${Math.abs(hours).toFixed(1)}h over`
    : hours < 24
    ? `${hours.toFixed(1)}h left`
    : `${Math.floor(hours / 24)}d left`;

  return (
    <Badge
      variant={isBreached ? "red" : isUrgent ? "yellow" : "gray"}
      size="sm"
      className="gap-1"
    >
      <Clock className="h-3 w-3" />
      {label}
    </Badge>
  );
}
