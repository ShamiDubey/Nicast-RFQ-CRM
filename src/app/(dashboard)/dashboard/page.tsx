"use client";

import * as React from "react";
import {
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  Timer,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  RefreshCw,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  Cell,
  Legend,
} from "recharts";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { apiGet } from "@/lib/api-client";

/* ── Types ────────────────────────────────────────────────────────────── */

interface DashboardStats {
  readonly totalRfqs: number;
  readonly completed: number;
  readonly inProgress: number;
  readonly rejected: number;
  readonly avgCycleTimeDays: number;
  readonly slaCompliancePercent: number;
}

interface PipelineStage {
  readonly status: string;
  readonly count: number;
}

interface PipelineResponse {
  readonly pipeline: readonly PipelineStage[];
  readonly total: number;
}

/* ── Pipeline display config ──────────────────────────────────────────── */

const STATUS_LABELS: Record<string, string> = {
  email_received: "Email Received",
  parsing: "Parsing",
  pending_client_input: "Pending Client",
  marketing_review: "Marketing Review",
  qnpd_quotation: "QNPD Quotation",
  admin_review: "Admin Review",
  changes_requested: "Changes Requested",
  completed: "Completed",
  rejected: "Rejected",
  on_hold: "On Hold",
};

const STATUS_COLORS: Record<string, string> = {
  email_received: "#8b5cf6",
  parsing: "#a78bfa",
  pending_client_input: "#3b82f6",
  marketing_review: "#f59e0b",
  qnpd_quotation: "#6366f1",
  admin_review: "#818cf8",
  changes_requested: "#f97316",
  completed: "#22c55e",
  rejected: "#ef4444",
  on_hold: "#6b7280",
};

/* ── Fallback data (escalation & team — not yet served by API) ─────── */

const WEEKLY_DATA = [
  { day: "Mon", received: 8, completed: 5 },
  { day: "Tue", received: 12, completed: 9 },
  { day: "Wed", received: 6, completed: 7 },
  { day: "Thu", received: 10, completed: 11 },
  { day: "Fri", received: 14, completed: 8 },
  { day: "Sat", received: 3, completed: 4 },
  { day: "Sun", received: 1, completed: 2 },
];

const ESCALATION_DATA = [
  {
    id: "RFQ-2024-0142",
    client: "Haifa Steel Works",
    part: "Custom Stainless Flange DN150",
    slaRemaining: -2.5,
    status: "breached" as const,
    assignee: "Yael Cohen",
  },
  {
    id: "RFQ-2024-0139",
    client: "Tel Aviv Metals Ltd",
    part: "Inconel 625 Pipe Fitting",
    slaRemaining: -1.0,
    status: "breached" as const,
    assignee: "David Levy",
  },
  {
    id: "RFQ-2024-0145",
    client: "Ashdod Marine Corp",
    part: "Duplex 2205 Reducer",
    slaRemaining: 3.2,
    status: "near-breach" as const,
    assignee: "Sarah Mizrahi",
  },
  {
    id: "RFQ-2024-0147",
    client: "Negev Industrial",
    part: "Carbon Steel Elbow 90 deg",
    slaRemaining: 5.1,
    status: "near-breach" as const,
    assignee: "Oren Shapira",
  },
];

const TEAM_PERFORMANCE = [
  {
    name: "Yael Cohen",
    role: "Marketing",
    completed: 24,
    avgTime: "14.2h",
    slaRate: "96%",
    trend: "up" as const,
  },
  {
    name: "David Levy",
    role: "QNPD",
    completed: 31,
    avgTime: "22.5h",
    slaRate: "91%",
    trend: "down" as const,
  },
  {
    name: "Sarah Mizrahi",
    role: "Marketing",
    completed: 19,
    avgTime: "12.8h",
    slaRate: "98%",
    trend: "up" as const,
  },
  {
    name: "Oren Shapira",
    role: "QNPD",
    completed: 28,
    avgTime: "19.7h",
    slaRate: "93%",
    trend: "up" as const,
  },
  {
    name: "Noa Goldberg",
    role: "Admin",
    completed: 45,
    avgTime: "8.4h",
    slaRate: "97%",
    trend: "up" as const,
  },
];

/* ── Custom Recharts Tooltip ───────────────────────────────────────────── */

function CustomTooltip({
  active,
  payload,
  label,
}: {
  readonly active?: boolean;
  readonly payload?: ReadonlyArray<{ readonly name: string; readonly value: number; readonly color: string }>;
  readonly label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-[var(--border)] bg-bg-elevated px-3 py-2 shadow-lg">
      <p className="text-xs font-medium text-foreground mb-1">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="text-xs text-secondary">
          <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ backgroundColor: entry.color }} />
          {entry.name}: <span className="text-foreground font-medium">{entry.value}</span>
        </p>
      ))}
    </div>
  );
}

/* ── Helper: format cycle time ─────────────────────────────────────────── */

function formatCycleTime(days: number): string {
  if (days < 1) {
    const hours = Math.round(days * 24 * 10) / 10;
    return `${hours}h`;
  }
  return `${days.toFixed(1)}d`;
}

/* ── Build KPI card definitions from API stats ─────────────────────────── */

function buildKpiCards(stats: DashboardStats) {
  return [
    {
      label: "Total RFQs",
      value: String(stats.totalRfqs),
      change: `${stats.inProgress} active`,
      changeType: "neutral" as const,
      icon: FileText,
      iconColor: "text-info",
      iconBg: "bg-info/10",
    },
    {
      label: "Completed",
      value: String(stats.completed),
      change: stats.totalRfqs > 0
        ? `${((stats.completed / stats.totalRfqs) * 100).toFixed(0)}% of total`
        : "0% of total",
      changeType: "positive" as const,
      icon: CheckCircle2,
      iconColor: "text-success",
      iconBg: "bg-success/10",
    },
    {
      label: "In Progress",
      value: String(stats.inProgress),
      change: stats.totalRfqs > 0
        ? `${((stats.inProgress / stats.totalRfqs) * 100).toFixed(0)}% of total`
        : "0% of total",
      changeType: "warning" as const,
      icon: Clock,
      iconColor: "text-warning",
      iconBg: "bg-warning/10",
    },
    {
      label: "Rejected",
      value: String(stats.rejected),
      change: stats.totalRfqs > 0
        ? `${((stats.rejected / stats.totalRfqs) * 100).toFixed(0)}% of total`
        : "0% of total",
      changeType: stats.rejected === 0 ? ("positive" as const) : ("negative" as const),
      icon: XCircle,
      iconColor: "text-error",
      iconBg: "bg-error/10",
    },
    {
      label: "Avg Cycle Time",
      value: formatCycleTime(stats.avgCycleTimeDays),
      change: stats.avgCycleTimeDays === 0 ? "No data yet" : "Completed RFQs",
      changeType: "neutral" as const,
      icon: Timer,
      iconColor: "text-accent",
      iconBg: "bg-accent/10",
    },
    {
      label: "SLA Compliance",
      value: `${stats.slaCompliancePercent}%`,
      change: stats.slaCompliancePercent >= 95
        ? "On target"
        : stats.slaCompliancePercent >= 90
        ? "Needs attention"
        : "Below target",
      changeType: stats.slaCompliancePercent >= 95
        ? ("positive" as const)
        : stats.slaCompliancePercent >= 90
        ? ("warning" as const)
        : ("negative" as const),
      icon: ShieldCheck,
      iconColor: "text-success",
      iconBg: "bg-success/10",
    },
  ];
}

/* ── Build pipeline chart data from API response ───────────────────────── */

function buildPipelineChartData(pipeline: readonly PipelineStage[]) {
  return pipeline
    .filter((stage) => stage.count > 0)
    .map((stage) => ({
      stage: STATUS_LABELS[stage.status] ?? stage.status,
      count: stage.count,
      fill: STATUS_COLORS[stage.status] ?? "#6b7280",
    }));
}

/* ── Page Component ────────────────────────────────────────────────────── */

export default function DashboardPage() {
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [pipelineData, setPipelineData] = React.useState<readonly PipelineStage[] | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchDashboardData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [statsRes, pipelineRes] = await Promise.all([
        apiGet<DashboardStats>("/api/dashboard/stats"),
        apiGet<PipelineResponse>("/api/dashboard/pipeline"),
      ]);

      if (statsRes.data) {
        setStats(statsRes.data);
      }

      if (pipelineRes.data) {
        setPipelineData(pipelineRes.data.pipeline);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load dashboard data";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return <DashboardError message={error} onRetry={fetchDashboardData} />;
  }

  const kpiCards = stats ? buildKpiCards(stats) : [];
  const pipelineChartData = pipelineData ? buildPipelineChartData(pipelineData) : [];

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Overview of your RFQ pipeline and team performance
          </p>
        </div>
        <Badge variant="green" dot>
          Live
        </Badge>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpiCards.map((kpi) => (
          <KpiCard key={kpi.label} {...kpi} />
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Pipeline Funnel */}
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Funnel</CardTitle>
            <CardDescription>Current RFQ distribution across stages</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              {pipelineChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={pipelineChartData} layout="vertical" margin={{ left: 12, right: 12 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
                    <XAxis type="number" tick={{ fill: "#6b6b82", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="stage"
                      width={120}
                      tick={{ fill: "#a0a0b8", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]} barSize={24}>
                      {pipelineChartData.map((entry) => (
                        <Cell key={entry.stage} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center">
                  <p className="text-sm text-muted">No pipeline data available</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Weekly Bar Chart — static fallback until API exists */}
        <Card>
          <CardHeader>
            <CardTitle>Weekly Activity</CardTitle>
            <CardDescription>RFQs received vs completed per day</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[280px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={WEEKLY_DATA} margin={{ left: -8, right: 12 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: "#a0a0b8", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "#6b6b82", fontSize: 12 }} axisLine={false} tickLine={false} />
                  <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    wrapperStyle={{ fontSize: 12, color: "#a0a0b8" }}
                  />
                  <Bar dataKey="received" name="Received" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={16} />
                  <Bar dataKey="completed" name="Completed" fill="#22c55e" radius={[4, 4, 0, 0]} barSize={16} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Escalation Panel + Team Performance */}
      <div className="grid gap-4 lg:grid-cols-5">
        {/* Escalation Panel */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-error" />
              <CardTitle>SLA Escalations</CardTitle>
            </div>
            <CardDescription>Breached and near-breached SLAs requiring attention</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[320px]">
              <div className="flex flex-col gap-3">
                {ESCALATION_DATA.map((item) => (
                  <div
                    key={item.id}
                    className={cn(
                      "rounded-lg border p-3 transition-all duration-200",
                      item.status === "breached"
                        ? "border-error/30 bg-error/5 hover:border-error/50"
                        : "border-warning/30 bg-warning/5 hover:border-warning/50"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-muted">{item.id}</span>
                          <Badge
                            variant={item.status === "breached" ? "red" : "yellow"}
                            size="sm"
                            dot
                          >
                            {item.status === "breached" ? "Breached" : "Near Breach"}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm font-medium text-foreground truncate">
                          {item.part}
                        </p>
                        <p className="text-xs text-secondary truncate">{item.client}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className={cn(
                            "text-sm font-semibold font-mono",
                            item.slaRemaining < 0 ? "text-error" : "text-warning"
                          )}
                        >
                          {item.slaRemaining < 0
                            ? `${Math.abs(item.slaRemaining).toFixed(1)}h over`
                            : `${item.slaRemaining.toFixed(1)}h left`}
                        </p>
                        <p className="text-xs text-muted mt-0.5">{item.assignee}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>

        {/* Team Performance Table */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
            <CardDescription>Monthly metrics by team member</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-[var(--border)]">
                    <th className="pb-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                      Member
                    </th>
                    <th className="pb-3 text-left text-xs font-medium text-muted uppercase tracking-wider">
                      Role
                    </th>
                    <th className="pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">
                      Completed
                    </th>
                    <th className="hidden md:table-cell pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">
                      Avg Time
                    </th>
                    <th className="pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">
                      SLA Rate
                    </th>
                    <th className="hidden md:table-cell pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">
                      Trend
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {TEAM_PERFORMANCE.map((member) => (
                    <tr
                      key={member.name}
                      className="border-b border-[var(--border)] last:border-0 transition-colors duration-200 hover:bg-bg-surface/50"
                    >
                      <td className="py-3">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar name={member.name} size="xs" />
                          <span className="text-sm font-medium text-foreground">
                            {member.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3">
                        <Badge variant="gray" size="sm">
                          {member.role}
                        </Badge>
                      </td>
                      <td className="py-3 text-right text-sm text-foreground font-medium">
                        {member.completed}
                      </td>
                      <td className="hidden md:table-cell py-3 text-right text-sm text-secondary font-mono">
                        {member.avgTime}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={cn(
                            "text-sm font-medium",
                            parseFloat(member.slaRate) >= 95
                              ? "text-success"
                              : parseFloat(member.slaRate) >= 90
                              ? "text-warning"
                              : "text-error"
                          )}
                        >
                          {member.slaRate}
                        </span>
                      </td>
                      <td className="hidden md:table-cell py-3 text-right">
                        {member.trend === "up" ? (
                          <TrendingUp className="ml-auto h-4 w-4 text-success" />
                        ) : (
                          <TrendingDown className="ml-auto h-4 w-4 text-error" />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ── KPI Card ──────────────────────────────────────────────────────────── */

interface KpiCardProps {
  readonly label: string;
  readonly value: string;
  readonly change: string;
  readonly changeType: "positive" | "negative" | "warning" | "neutral";
  readonly icon: React.ElementType;
  readonly iconColor: string;
  readonly iconBg: string;
}

function KpiCard({ label, value, change, changeType, icon: Icon, iconColor, iconBg }: KpiCardProps) {
  const changeColors = {
    positive: "text-success",
    negative: "text-error",
    warning: "text-warning",
    neutral: "text-muted",
  } as const;

  return (
    <Card interactive>
      <CardContent className="p-3 md:p-4">
        <div className="flex items-center gap-3">
          <div className={cn("flex h-9 w-9 items-center justify-center rounded-lg shrink-0", iconBg)}>
            <Icon className={cn("h-4 w-4", iconColor)} />
          </div>
          <div className="min-w-0">
            <p className="text-xs text-muted truncate">{label}</p>
            <p className="font-display text-xl font-bold text-foreground">{value}</p>
          </div>
        </div>
        <p className={cn("mt-2 text-xs", changeColors[changeType])}>{change}</p>
      </CardContent>
    </Card>
  );
}

/* ── Error State ──────────────────────────────────────────────────────── */

function DashboardError({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error/10">
        <AlertTriangle className="h-6 w-6 text-error" />
      </div>
      <div className="text-center">
        <h2 className="font-display text-lg font-semibold text-foreground">
          Failed to load dashboard
        </h2>
        <p className="mt-1 text-sm text-secondary max-w-md">
          {message}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg px-4 py-2",
          "bg-accent text-white text-sm font-medium",
          "transition-colors duration-200 hover:bg-accent/90",
          "focus:outline-none focus:ring-2 focus:ring-accent/50 focus:ring-offset-2 focus:ring-offset-bg-base",
        )}
      >
        <RefreshCw className="h-4 w-4" />
        Retry
      </button>
    </div>
  );
}

/* ── Loading Skeleton ──────────────────────────────────────────────────── */

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-2 h-4 w-72" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-[100px] rounded-lg" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-[360px] rounded-lg" />
        <Skeleton className="h-[360px] rounded-lg" />
      </div>
      <div className="grid gap-4 lg:grid-cols-5">
        <Skeleton className="h-[400px] rounded-lg lg:col-span-2" />
        <Skeleton className="h-[400px] rounded-lg lg:col-span-3" />
      </div>
    </div>
  );
}
