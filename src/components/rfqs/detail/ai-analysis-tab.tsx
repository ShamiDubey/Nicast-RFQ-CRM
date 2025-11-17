"use client";

import * as React from "react";
import {
  Cpu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  DollarSign,
  Lightbulb,
  Link2,
  TrendingUp,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface AiAnalysisData {
  readonly feasibility: {
    readonly score: number;
    readonly verdict: "feasible" | "conditional" | "not-feasible";
    readonly factors: readonly { readonly label: string; readonly status: "pass" | "warn" | "fail"; readonly detail: string }[];
  };
  readonly costEstimate: {
    readonly low: number;
    readonly mid: number;
    readonly high: number;
    readonly currency: string;
    readonly breakdown: readonly { readonly category: string; readonly amount: number }[];
    readonly confidence: number;
  };
  readonly similarRfqs: readonly {
    readonly id: string;
    readonly partName: string;
    readonly client: string;
    readonly similarity: number;
    readonly finalCost: number;
    readonly outcome: "completed" | "rejected";
  }[];
  readonly priorityReasoning: {
    readonly assignedPriority: "critical" | "high" | "medium" | "low";
    readonly reasons: readonly string[];
    readonly clientTier: string;
    readonly materialComplexity: "high" | "medium" | "low";
    readonly volumeImpact: "high" | "medium" | "low";
  };
  readonly lastUpdated: string;
}

interface AiAnalysisTabProps {
  readonly data: AiAnalysisData;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function AiAnalysisTab({ data }: AiAnalysisTabProps) {
  return (
    <div className="flex flex-col gap-4">
      {/* AI Header */}
      <div className="flex items-center gap-2 rounded-lg border border-accent/20 bg-accent/5 px-4 py-3">
        <Cpu className="h-4 w-4 text-accent" />
        <span className="text-sm font-medium text-foreground">AI-Powered Analysis</span>
        <Badge variant="purple" size="sm" className="ml-auto">
          Updated {formatRelativeTime(data.lastUpdated)}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Feasibility Analysis */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-accent" />
              <CardTitle>Feasibility Analysis</CardTitle>
            </div>
            <CardDescription>Manufacturing capability assessment</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Score */}
            <div className="flex items-center gap-3 mb-4">
              <div
                className={cn(
                  "flex h-12 w-12 items-center justify-center rounded-full text-lg font-bold font-mono",
                  data.feasibility.verdict === "feasible"
                    ? "bg-success/10 text-success"
                    : data.feasibility.verdict === "conditional"
                    ? "bg-warning/10 text-warning"
                    : "bg-error/10 text-error"
                )}
              >
                {data.feasibility.score}
              </div>
              <div>
                <p className="text-sm font-medium text-foreground capitalize">
                  {data.feasibility.verdict === "not-feasible" ? "Not Feasible" : data.feasibility.verdict}
                </p>
                <p className="text-xs text-muted">Feasibility Score / 100</p>
              </div>
            </div>

            <Separator className="mb-3" />

            {/* Factors */}
            <div className="flex flex-col gap-2">
              {data.feasibility.factors.map((factor) => (
                <div key={factor.label} className="flex items-start gap-2">
                  {factor.status === "pass" ? (
                    <CheckCircle2 className="h-4 w-4 text-success shrink-0 mt-0.5" />
                  ) : factor.status === "warn" ? (
                    <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-error shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">{factor.label}</p>
                    <p className="text-xs text-muted">{factor.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Cost Estimate */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-accent" />
              <CardTitle>AI Cost Estimate</CardTitle>
            </div>
            <CardDescription>Confidence: {data.costEstimate.confidence}%</CardDescription>
          </CardHeader>
          <CardContent>
            {/* Range */}
            <div className="flex items-end justify-between gap-2 mb-4">
              <div className="text-center">
                <p className="text-xs text-muted">Low</p>
                <p className="text-sm font-mono text-secondary">
                  {data.costEstimate.currency}{data.costEstimate.low.toLocaleString()}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted">Estimate</p>
                <p className="text-xl font-mono font-bold text-foreground">
                  {data.costEstimate.currency}{data.costEstimate.mid.toLocaleString()}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-muted">High</p>
                <p className="text-sm font-mono text-secondary">
                  {data.costEstimate.currency}{data.costEstimate.high.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Range Bar */}
            <div className="relative h-2 rounded-full bg-bg-surface mb-4">
              <div
                className="absolute h-full rounded-full bg-gradient-to-r from-accent/60 via-accent to-accent/60"
                style={{
                  left: `${(data.costEstimate.low / data.costEstimate.high) * 100}%`,
                  right: "0%",
                }}
              />
              <div
                className="absolute top-1/2 h-3 w-3 rounded-full border-2 border-accent bg-bg-primary -translate-y-1/2"
                style={{
                  left: `${(data.costEstimate.mid / data.costEstimate.high) * 100}%`,
                }}
              />
            </div>

            <Separator className="mb-3" />

            {/* Breakdown */}
            <div className="flex flex-col gap-2">
              {data.costEstimate.breakdown.map((item) => (
                <div key={item.category} className="flex items-center justify-between">
                  <span className="text-xs text-secondary">{item.category}</span>
                  <span className="text-xs font-mono text-foreground">
                    {data.costEstimate.currency}{item.amount.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Similar RFQs */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-accent" />
              <CardTitle>Similar RFQs</CardTitle>
            </div>
            <CardDescription>Historical matches from the database</CardDescription>
          </CardHeader>
          <CardContent>
            {data.similarRfqs.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">No similar RFQs found</p>
            ) : (
              <div className="flex flex-col gap-2">
                {data.similarRfqs.map((rfq) => (
                  <div
                    key={rfq.id}
                    className="flex items-center gap-3 rounded-md border border-[var(--border)] bg-bg-secondary/50 p-2.5 transition-colors hover:border-[var(--border-hover)]"
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/10 shrink-0">
                      <span className="text-xs font-bold text-accent">{rfq.similarity}%</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">{rfq.partName}</p>
                      <p className="text-xs text-muted">{rfq.client} - {rfq.id}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-mono text-foreground">${rfq.finalCost.toLocaleString()}</p>
                      <Badge variant={rfq.outcome === "completed" ? "green" : "red"} size="sm">
                        {rfq.outcome}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Priority Reasoning */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-accent" />
              <CardTitle>Priority Reasoning</CardTitle>
            </div>
            <CardDescription>Why this RFQ was assigned its priority level</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2 mb-4">
              <Badge
                variant={
                  data.priorityReasoning.assignedPriority === "critical"
                    ? "red"
                    : data.priorityReasoning.assignedPriority === "high"
                    ? "yellow"
                    : data.priorityReasoning.assignedPriority === "medium"
                    ? "blue"
                    : "gray"
                }
                dot
                size="lg"
              >
                {data.priorityReasoning.assignedPriority.charAt(0).toUpperCase() +
                  data.priorityReasoning.assignedPriority.slice(1)}
              </Badge>
            </div>

            <div className="flex flex-col gap-3 mb-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Client Tier</span>
                <Badge variant="purple" size="sm">{data.priorityReasoning.clientTier}</Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Material Complexity</span>
                <Badge
                  variant={
                    data.priorityReasoning.materialComplexity === "high"
                      ? "red"
                      : data.priorityReasoning.materialComplexity === "medium"
                      ? "yellow"
                      : "green"
                  }
                  size="sm"
                >
                  {data.priorityReasoning.materialComplexity}
                </Badge>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Volume Impact</span>
                <Badge
                  variant={
                    data.priorityReasoning.volumeImpact === "high"
                      ? "red"
                      : data.priorityReasoning.volumeImpact === "medium"
                      ? "yellow"
                      : "green"
                  }
                  size="sm"
                >
                  {data.priorityReasoning.volumeImpact}
                </Badge>
              </div>
            </div>

            <Separator className="mb-3" />

            <div className="flex flex-col gap-2">
              {data.priorityReasoning.reasons.map((reason, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <TrendingUp className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                  <p className="text-xs text-secondary leading-relaxed">{reason}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffMin = Math.floor(diffMs / (1000 * 60));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}
