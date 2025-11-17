"use client";

import * as React from "react";
import Link from "next/link";
import {
  Calculator,
  Clock,
  AlertTriangle,
  RotateCcw,
  History,
  Link2,
  DollarSign,
  TrendingUp,
  FileText,
  RefreshCw,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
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
  readonly tags: string[] | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

/* -- Similar RFQ API type ------------------------------------------------- */

interface ApiSimilarRfq {
  readonly id: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly status: string;
  readonly estimatedValue: string | null;
  readonly finalQuotedValue: string | null;
  readonly clientName: string | null;
  readonly similarity: number;
}

/* -- Derived Types -------------------------------------------------------- */

interface QuoteQueueItem {
  readonly id: string;
  readonly rfqNumber: string;
  readonly partName: string;
  readonly client: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly slaHoursRemaining: number;
  readonly slaBreached: boolean;
  readonly estimatedValue: string | null;
  readonly totalParts: number | null;
  readonly receivedAt: string;
}

interface ChangesRequestedItem {
  readonly id: string;
  readonly rfqNumber: string;
  readonly partName: string;
  readonly client: string;
  readonly updatedAt: string;
  readonly assigneeName: string | null;
}

interface SimilarRfqItem {
  readonly id: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly quotedAmount: number;
  readonly similarity: number;
  readonly clientName: string | null;
}

/* -- Helpers -------------------------------------------------------------- */

function computeSlaHoursRemaining(slaDeadline: string | null): number {
  if (!slaDeadline) return 999;
  const deadline = new Date(slaDeadline).getTime();
  return (deadline - Date.now()) / (1000 * 60 * 60);
}

function mapToQuoteQueueItem(row: ApiRfqRow): QuoteQueueItem {
  return {
    id: row.id,
    rfqNumber: row.rfqNumber,
    partName: row.subject,
    client: row.clientName ?? "Unknown Client",
    priority: row.priority,
    slaHoursRemaining: row.slaBreached
      ? -Math.abs(computeSlaHoursRemaining(row.slaDeadline))
      : computeSlaHoursRemaining(row.slaDeadline),
    slaBreached: row.slaBreached,
    estimatedValue: row.estimatedValue,
    totalParts: row.totalParts,
    receivedAt: row.createdAt,
  };
}

function mapToChangesItem(row: ApiRfqRow): ChangesRequestedItem {
  return {
    id: row.id,
    rfqNumber: row.rfqNumber,
    partName: row.subject,
    client: row.clientName ?? "Unknown Client",
    updatedAt: row.updatedAt,
    assigneeName: row.assigneeName,
  };
}

const PRIORITY_VARIANT: Record<string, "red" | "yellow" | "blue" | "gray"> = {
  critical: "red",
  high: "yellow",
  medium: "blue",
  low: "gray",
};

/* -- Page Component ------------------------------------------------------- */

export default function QnpdDashboardPage() {
  const [quoteQueue, setQuoteQueue] = React.useState<readonly QuoteQueueItem[]>([]);
  const [changesRequested, setChangesRequested] = React.useState<readonly ChangesRequestedItem[]>([]);
  const [completedHistory, setCompletedHistory] = React.useState<readonly ApiRfqRow[]>([]);
  const [similarRfqs, setSimilarRfqs] = React.useState<readonly SimilarRfqItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch quotation queue, changes-requested, and completed history in parallel
      const [quoteRes, changesRes, completedRes] = await Promise.all([
        apiGet<readonly ApiRfqRow[]>("/api/rfqs", {
          status: "qnpd_quotation",
          limit: 50,
        }),
        apiGet<readonly ApiRfqRow[]>("/api/rfqs", {
          status: "changes_requested",
          limit: 20,
        }),
        apiGet<readonly ApiRfqRow[]>("/api/rfqs", {
          status: "completed",
          limit: 10,
        }),
      ]);

      if (!quoteRes.success || !quoteRes.data) {
        setError(quoteRes.error ?? "Failed to load quotation queue");
        return;
      }

      const queueItems = quoteRes.data.map(mapToQuoteQueueItem);
      setQuoteQueue(queueItems);

      if (changesRes.success && changesRes.data) {
        setChangesRequested(changesRes.data.map(mapToChangesItem));
      } else {
        setChangesRequested([]);
      }

      if (completedRes.success && completedRes.data) {
        setCompletedHistory(completedRes.data);
      } else {
        setCompletedHistory([]);
      }

      // Fetch similar RFQs for the first item in the queue (if any)
      if (queueItems.length > 0) {
        try {
          const similarRes = await apiGet<{ readonly similar: readonly ApiSimilarRfq[] }>(
            `/api/rfqs/${queueItems[0]!.id}/similar`,
          );

          if (similarRes.success && similarRes.data?.similar) {
            setSimilarRfqs(
              similarRes.data.similar.map((s) => ({
                id: s.id,
                rfqNumber: s.rfqNumber,
                subject: s.subject,
                quotedAmount: s.finalQuotedValue
                  ? Number(s.finalQuotedValue)
                  : s.estimatedValue
                  ? Number(s.estimatedValue)
                  : 0,
                similarity: Math.round(s.similarity * 100),
                clientName: s.clientName,
              })),
            );
          } else {
            setSimilarRfqs([]);
          }
        } catch {
          // Similar RFQs are non-critical; silently fall back to empty
          setSimilarRfqs([]);
        }
      } else {
        setSimilarRfqs([]);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load QNPD data";
      setError(message);
      setQuoteQueue([]);
      setChangesRequested([]);
      setSimilarRfqs([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-4 w-72" />
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[90px] rounded-lg" />
          ))}
        </div>
        <Skeleton className="h-[400px] rounded-lg" />
      </div>
    );
  }

  const breachedCount = quoteQueue.filter((q) => q.slaHoursRemaining <= 0).length;
  const totalEstimatedValue = quoteQueue.reduce((sum, q) => {
    const val = q.estimatedValue ? Number(q.estimatedValue) : 0;
    return sum + val;
  }, 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <Calculator className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              QNPD Dashboard
            </h1>
            <p className="text-sm text-secondary">
              Quotation queue, cost preparation, and pricing history
            </p>
          </div>
        </div>
        <Button variant="ghost" size="sm" className="gap-1.5" onClick={fetchData}>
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
                <p className="text-sm font-medium text-error">Failed to load data</p>
                <p className="text-xs text-secondary mt-0.5">{error}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={fetchData}>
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
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
                <FileText className="h-4 w-4 text-accent" />
              </div>
              <div>
                <p className="text-xs text-muted">Quote Queue</p>
                <p className="font-display text-xl font-bold text-foreground">{quoteQueue.length}</p>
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
                <p className="text-xs text-muted">Breached</p>
                <p className="font-display text-xl font-bold text-error">{breachedCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/10">
                <RotateCcw className="h-4 w-4 text-warning" />
              </div>
              <div>
                <p className="text-xs text-muted">Changes Requested</p>
                <p className="font-display text-xl font-bold text-warning">{changesRequested.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success/10">
                <DollarSign className="h-4 w-4 text-success" />
              </div>
              <div>
                <p className="text-xs text-muted">Queue Value (Est.)</p>
                <p className="font-display text-xl font-bold text-foreground">
                  {totalEstimatedValue > 0
                    ? `$${(totalEstimatedValue / 1000).toFixed(1)}K`
                    : "N/A"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Left: Quote Queue + Changes */}
        <div className="lg:col-span-2 flex flex-col gap-4">
          {/* My Quote Queue */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>My Quote Queue</CardTitle>
                  <CardDescription>RFQs awaiting cost quotation preparation</CardDescription>
                </div>
                <Badge variant="purple" size="sm">{quoteQueue.length} pending</Badge>
              </div>
            </CardHeader>
            <CardContent>
              {quoteQueue.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-success/10 mb-3">
                    <Calculator className="h-6 w-6 text-success" />
                  </div>
                  <p className="text-sm font-medium text-foreground">No pending quotes</p>
                  <p className="text-xs text-muted mt-1">All quotations are up to date</p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {quoteQueue.map((item) => {
                    const isBreached = item.slaHoursRemaining <= 0;
                    const isUrgent = item.slaHoursRemaining > 0 && item.slaHoursRemaining < 6;
                    const aiEstimate = item.estimatedValue ? Number(item.estimatedValue) : null;

                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "rounded-lg border p-4 transition-all duration-200",
                          isBreached
                            ? "border-error/30 bg-error/5"
                            : isUrgent
                            ? "border-warning/30 bg-warning/5"
                            : "border-[var(--border)] hover:border-[var(--border-hover)]"
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-mono text-muted">{item.rfqNumber}</span>
                              <Badge variant={PRIORITY_VARIANT[item.priority] ?? "gray"} size="sm" dot>
                                {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)}
                              </Badge>
                              <SlaCountdown hours={item.slaHoursRemaining} />
                            </div>
                            <p className="mt-1.5 text-sm font-medium text-foreground">{item.partName}</p>
                            <p className="text-xs text-secondary">{item.client}</p>

                            <div className="mt-2 flex items-center gap-4 text-xs text-muted">
                              {item.totalParts !== null && item.totalParts > 0 ? (
                                <span>Parts: <span className="text-secondary">{item.totalParts}</span></span>
                              ) : null}
                              {aiEstimate !== null && aiEstimate > 0 ? (
                                <span>AI Est: <span className="text-accent font-mono">${aiEstimate.toLocaleString()}</span></span>
                              ) : (
                                <span className="text-muted italic">No cost estimate</span>
                              )}
                            </div>
                          </div>

                          <Link href={`/rfqs/${item.id}`}>
                            <Button variant="secondary" size="sm" className="gap-1.5 shrink-0">
                              <Calculator className="h-3.5 w-3.5" />
                              Prepare Quote
                            </Button>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Changes Requested */}
          {changesRequested.length > 0 ? (
            <Card className="border-warning/20">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-warning" />
                  <CardTitle>Changes Requested</CardTitle>
                  <Badge variant="yellow" size="sm">{changesRequested.length}</Badge>
                </div>
                <CardDescription>Quotations returned by admin for revision</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-3">
                  {changesRequested.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-warning/20 bg-warning/5 p-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono text-muted">{item.rfqNumber}</span>
                            <Badge variant="yellow" size="sm">Revision</Badge>
                          </div>
                          <p className="mt-1 text-sm font-medium text-foreground">{item.partName}</p>
                          <p className="text-xs text-secondary">{item.client}</p>

                          {/* Reviewer info */}
                          <div className="mt-2 rounded bg-bg-secondary/50 px-3 py-2 border-l-2 border-warning/40">
                            <p className="text-xs text-muted italic leading-relaxed">
                              Changes were requested. Open the RFQ to view reviewer comments and revision details.
                            </p>
                            <p className="text-xs text-muted mt-1">
                              Updated {new Date(item.updatedAt).toLocaleDateString("en-IL", {
                                month: "short",
                                day: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>

                        <Link href={`/rfqs/${item.id}`}>
                          <Button variant="secondary" size="sm" className="gap-1.5 shrink-0">
                            <RotateCcw className="h-3.5 w-3.5" />
                            Revise
                          </Button>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : null}

          {/* Quote History */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 text-accent" />
                <CardTitle>Quote History</CardTitle>
              </div>
              <CardDescription>Your recently completed quotations</CardDescription>
            </CardHeader>
            <CardContent>
              {completedHistory.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <History className="h-8 w-8 text-muted/40 mb-2" />
                  <p className="text-sm text-muted">No completed quotes yet</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {completedHistory.map((rfq) => (
                    <Link
                      key={rfq.id}
                      href={`/rfqs/${rfq.id}`}
                      className="flex items-center justify-between rounded-lg border border-[var(--border)] bg-bg-secondary/50 px-3 py-2.5 hover:border-[var(--border-hover)] transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{rfq.subject}</p>
                        <p className="text-xs text-muted">{rfq.rfqNumber} &middot; {rfq.clientName ?? "Unknown"}</p>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <p className="text-sm font-mono font-medium text-emerald-400">
                          {rfq.finalQuotedValue ? `₹${Number(rfq.finalQuotedValue).toLocaleString()}` : "—"}
                        </p>
                        <Badge variant="green" size="sm">Completed</Badge>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right: Similar RFQs Panel + Stats */}
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Link2 className="h-4 w-4 text-accent" />
                <CardTitle>Similar RFQs</CardTitle>
              </div>
              <CardDescription>
                AI-matched historical RFQs for pricing reference
              </CardDescription>
            </CardHeader>
            <CardContent>
              {similarRfqs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-6 text-center">
                  <Link2 className="h-8 w-8 text-muted/40 mb-2" />
                  <p className="text-sm text-muted">No similar RFQs found</p>
                  <p className="text-xs text-muted/60 mt-1">
                    AI similarity search requires embeddings to be generated for queue items
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {similarRfqs.map((rfq) => (
                    <div
                      key={rfq.id}
                      className="rounded-lg border border-[var(--border)] bg-bg-secondary/50 p-3 transition-colors hover:border-[var(--border-hover)]"
                    >
                      <div className="flex items-center gap-2 mb-1.5">
                        <div className="flex h-7 w-7 items-center justify-center rounded-full bg-accent/10 shrink-0">
                          <span className="text-2xs font-bold text-accent">{rfq.similarity}%</span>
                        </div>
                        <span className="text-xs font-mono text-muted">{rfq.rfqNumber}</span>
                      </div>
                      <p className="text-sm text-foreground leading-snug">{rfq.subject}</p>
                      <div className="mt-2 flex items-center justify-between text-xs">
                        <span className="text-muted">{rfq.clientName ?? "Unknown"}</span>
                        {rfq.quotedAmount > 0 ? (
                          <span className="font-mono text-foreground font-medium">
                            ${rfq.quotedAmount.toLocaleString()}
                          </span>
                        ) : (
                          <span className="text-muted italic">No quote</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-accent" />
                <CardTitle>Queue Overview</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Pending Quotes</span>
                  <span className="text-sm font-semibold text-foreground">{quoteQueue.length}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Changes Requested</span>
                  <span className="text-sm font-semibold text-warning">{changesRequested.length}</span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Breached SLAs</span>
                  <span className={cn(
                    "text-sm font-semibold",
                    breachedCount > 0 ? "text-error" : "text-success",
                  )}>
                    {breachedCount}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Queue Est. Value</span>
                  <span className="text-sm font-semibold font-mono text-foreground">
                    {totalEstimatedValue > 0
                      ? `$${(totalEstimatedValue / 1000).toFixed(1)}K`
                      : "N/A"}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted">Similar Matches</span>
                  <span className="text-sm font-semibold text-foreground">{similarRfqs.length}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

/* -- SLA Countdown Badge -------------------------------------------------- */

function SlaCountdown({ hours }: { readonly hours: number }) {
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
