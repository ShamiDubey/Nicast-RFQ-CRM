"use client";

import * as React from "react";
import {
  BarChart3,
  TrendingUp,
  DollarSign,
  Users,
  Download,
  FileSpreadsheet,
  FileText,
  Cpu,
} from "lucide-react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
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
import { Separator } from "@/components/ui/separator";

import { apiGet } from "@/lib/api-client";

/* ── Types ─────────────────────────────────────────────────────────────── */

interface DashboardStats {
  readonly totalRfqs: number;
  readonly completed: number;
  readonly inProgress: number;
  readonly rejected: number;
  readonly avgCycleTimeDays: number;
  readonly slaCompliancePercent: number;
}

interface PipelineItem {
  readonly status: string;
  readonly count: number;
}

interface ClientRow {
  readonly id: string;
  readonly companyName: string;
  readonly totalRfqs: number;
  readonly totalOrderValue: number;
  readonly conversionRate: number;
}

/* ── Pie Colors ────────────────────────────────────────────────────────── */

const PIE_COLORS = ["#6366f1", "#818cf8", "#3b82f6", "#22c55e", "#f59e0b", "#6b6b82"];

/* ── Custom Tooltip ────────────────────────────────────────────────────── */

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

/* ── Page Component ────────────────────────────────────────────────────── */

export default function ReportsPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [stats, setStats] = React.useState<DashboardStats | null>(null);
  const [pipeline, setPipeline] = React.useState<PipelineItem[]>([]);
  const [clients, setClients] = React.useState<ClientRow[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    async function load() {
      try {
        const [statsRes, pipelineRes, clientsRes] = await Promise.all([
          apiGet<DashboardStats>("/api/dashboard/stats"),
          apiGet<PipelineItem[]>("/api/dashboard/pipeline"),
          apiGet<ClientRow[]>("/api/clients", { limit: 10 }),
        ]);
        setStats(statsRes.data ?? null);
        // Pipeline API returns { pipeline: [...], total } wrapped in apiSuccess
        const pipeData = pipelineRes.data;
        if (Array.isArray(pipeData)) {
          setPipeline(pipeData);
        } else if (pipeData && typeof pipeData === "object" && "pipeline" in pipeData) {
          setPipeline((pipeData as { pipeline: PipelineItem[] }).pipeline ?? []);
        } else {
          setPipeline([]);
        }
        // Clients API returns { clients: [...] } or [...] depending on pagination
        const clientData = clientsRes.data;
        if (Array.isArray(clientData)) {
          setClients(clientData);
        } else if (clientData && typeof clientData === "object" && "clients" in clientData) {
          setClients((clientData as { clients: ClientRow[] }).clients ?? []);
        } else {
          setClients([]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load reports");
      } finally {
        setIsLoading(false);
      }
    }
    void load();
  }, []);

  if (isLoading) {
    return <ReportsSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 py-20">
        <p className="text-sm text-error">{error}</p>
        <Button variant="secondary" size="sm" onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  // Build pipeline chart data from real pipeline counts
  const pipelineChartData = pipeline.map((p) => ({
    status: p.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    count: p.count,
  }));

  // Build client distribution for pie chart (top 5 + others)
  const sortedClients = [...clients].sort((a, b) => b.totalRfqs - a.totalRfqs);
  const topClients = sortedClients.slice(0, 5);
  const othersCount = sortedClients.slice(5).reduce((s, c) => s + c.totalRfqs, 0);
  const clientDistribution = [
    ...topClients.map((c, i) => ({ name: c.companyName, value: c.totalRfqs, fill: PIE_COLORS[i] ?? "#6b6b82" })),
    ...(othersCount > 0 ? [{ name: "Others", value: othersCount, fill: "#6b6b82" }] : []),
  ];

  // AI module cost data — populated from ai_module_logs when available
  const aiModuleCosts: { module: string; calls: number; inputTokens: number; outputTokens: number; cost: number }[] = [];
  const totalAiCost = aiModuleCosts.reduce((sum, m) => sum + m.cost, 0);
  const totalAiCalls = aiModuleCosts.reduce((sum, m) => sum + m.calls, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <BarChart3 className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Reports
            </h1>
            <p className="text-sm text-secondary">
              Pipeline analytics, performance metrics, and AI spend
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" className="gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Excel
          </Button>
          <Button variant="secondary" size="sm" className="gap-1.5">
            <FileText className="h-3.5 w-3.5" />
            Export PDF
          </Button>
        </div>
      </div>

      {/* Pipeline Status Distribution */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-accent" />
            <CardTitle>Pipeline Status Distribution</CardTitle>
          </div>
          <CardDescription>
            Current RFQ count by status — Total: {stats?.totalRfqs ?? 0} | Completed: {stats?.completed ?? 0} | Rejected: {stats?.rejected ?? 0}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-[320px] overflow-x-auto">
            <div className="min-w-[400px] h-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineChartData} margin={{ left: -8, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="status" tick={{ fill: "#a0a0b8", fontSize: 10 }} axisLine={false} tickLine={false} angle={-20} textAnchor="end" height={60} />
                <YAxis tick={{ fill: "#6b6b82", fontSize: 12 }} axisLine={false} tickLine={false} />
                <RechartsTooltip content={<CustomTooltip />} cursor={{ fill: "rgba(255,255,255,0.02)" }} />
                <Bar dataKey="count" name="RFQs" fill="#6366f1" radius={[4, 4, 0, 0]} barSize={28} />
              </BarChart>
            </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Monthly Performance + Client Distribution */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Monthly Performance */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-success" />
              <CardTitle>Monthly Performance</CardTitle>
            </div>
            <CardDescription>Revenue trend and quotation win rate</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col items-center justify-center h-[300px] text-center gap-3">
              <TrendingUp className="h-10 w-10 text-muted" />
              <div>
                <p className="text-sm font-medium text-foreground">
                  SLA Compliance: {stats?.slaCompliancePercent?.toFixed(1) ?? "—"}%
                </p>
                <p className="text-sm text-secondary mt-1">
                  Avg Cycle Time: {stats?.avgCycleTimeDays?.toFixed(1) ?? "—"} days
                </p>
                <p className="text-xs text-muted mt-3">
                  Monthly trend charts populate as more RFQs are processed.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Client Distribution Pie */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-info" />
              <CardTitle>Client Distribution</CardTitle>
            </div>
            <CardDescription>RFQs by client share</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={clientDistribution}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={90}
                    dataKey="value"
                    nameKey="name"
                    stroke="none"
                  >
                    {clientDistribution.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0];
                      return (
                        <div className="rounded-lg border border-[var(--border)] bg-bg-elevated px-3 py-2 shadow-lg">
                          <p className="text-xs font-medium text-foreground">{d?.name}</p>
                          <p className="text-xs text-secondary">
                            RFQs: <span className="text-foreground font-medium">{d?.value}</span>
                          </p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AI Module Cost Report */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-accent" />
                <CardTitle>AI Module Cost Report</CardTitle>
              </div>
              <CardDescription className="mt-1.5">
                API spend breakdown by AI module for the current billing period
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-xs text-muted">Total Calls</p>
                <p className="text-sm font-mono font-semibold text-foreground">
                  {totalAiCalls.toLocaleString()}
                </p>
              </div>
              <Separator orientation="vertical" className="h-8" />
              <div className="text-right">
                <p className="text-xs text-muted">Total Spend</p>
                <p className="text-sm font-mono font-semibold text-accent">
                  ${totalAiCost.toFixed(2)}
                </p>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">Module</th>
                  <th className="px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">API Calls</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Input Tokens</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Output Tokens</th>
                  <th className="px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Cost</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">% of Total</th>
                </tr>
              </thead>
              <tbody>
                {aiModuleCosts.map((module) => (
                  <tr key={module.module} className="border-b border-[var(--border)] last:border-0 hover:bg-bg-surface/30 transition-colors">
                    <td className="px-3 py-2.5 text-sm text-foreground font-medium">{module.module}</td>
                    <td className="px-3 py-2.5 text-right text-sm font-mono text-secondary">{module.calls.toLocaleString()}</td>
                    <td className="hidden md:table-cell px-3 py-2.5 text-right text-sm font-mono text-secondary">{(module.inputTokens / 1000).toFixed(0)}k</td>
                    <td className="hidden md:table-cell px-3 py-2.5 text-right text-sm font-mono text-secondary">{module.outputTokens > 0 ? `${(module.outputTokens / 1000).toFixed(0)}k` : "-"}</td>
                    <td className="px-3 py-2.5 text-right text-sm font-mono font-medium text-foreground">${module.cost.toFixed(2)}</td>
                    <td className="hidden md:table-cell px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-16 rounded-full bg-faint/60 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${(module.cost / totalAiCost) * 100}%` }}
                          />
                        </div>
                        <span className="text-xs font-mono text-muted w-10 text-right">
                          {((module.cost / totalAiCost) * 100).toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Client Analytics */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-info" />
                <CardTitle>Client Analytics</CardTitle>
              </div>
              <CardDescription className="mt-1.5">Top clients by RFQ count and total order value</CardDescription>
            </div>
            <Button variant="secondary" size="sm" className="gap-1.5">
              <Download className="h-3.5 w-3.5" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">#</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">Client</th>
                  <th className="px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">RFQ Count</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Total Value</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Conversion</th>
                  <th className="hidden md:table-cell px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Share</th>
                </tr>
              </thead>
              <tbody>
                {sortedClients.map((client, index) => {
                  const totalRfqs = sortedClients.reduce((s, c) => s + c.totalRfqs, 0) || 1;
                  return (
                    <tr key={client.id} className="border-b border-[var(--border)] last:border-0 hover:bg-bg-surface/30 transition-colors">
                      <td className="px-3 py-2.5 text-sm font-mono text-muted">{index + 1}</td>
                      <td className="px-3 py-2.5 text-sm text-foreground font-medium">{client.companyName}</td>
                      <td className="px-3 py-2.5 text-right text-sm font-mono text-foreground">{client.totalRfqs}</td>
                      <td className="hidden md:table-cell px-3 py-2.5 text-right text-sm font-mono text-foreground">{Number(client.totalOrderValue || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })}</td>
                      <td className="hidden md:table-cell px-3 py-2.5 text-right text-sm font-mono text-secondary">{(client.conversionRate * 100).toFixed(0)}%</td>
                      <td className="hidden md:table-cell px-3 py-2.5 text-right">
                        <Badge variant={index < 3 ? "purple" : "gray"} size="sm">
                          {((client.totalRfqs / totalRfqs) * 100).toFixed(1)}%
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Loading Skeleton ──────────────────────────────────────────────────── */

function ReportsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <Skeleton className="h-8 w-32" />
          <Skeleton className="mt-2 h-4 w-72" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>
      <Skeleton className="h-[380px] rounded-lg" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[380px] rounded-lg lg:col-span-2" />
        <Skeleton className="h-[380px] rounded-lg" />
      </div>
      <Skeleton className="h-[350px] rounded-lg" />
      <Skeleton className="h-[350px] rounded-lg" />
    </div>
  );
}
