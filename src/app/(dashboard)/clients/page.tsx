"use client";

import * as React from "react";
import {
  Users,
  Search,
  Building2,
  TrendingUp,
  Mail,
  Star,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { apiGet } from "@/lib/api-client";

/* -- Types ----------------------------------------------------------------- */

interface ClientRow {
  readonly id: string;
  readonly companyName: string;
  readonly contactName: string | null;
  readonly contactEmail: string | null;
  readonly contactPhone: string | null;
  readonly city: string | null;
  readonly state: string | null;
  readonly country: string | null;
  readonly tier: string | null;
  readonly totalRfqs: number;
  readonly convertedRfqs: number;
  readonly conversionRate: string | null;
  readonly totalOrderValue: string | null;
  readonly lastRfqAt: string | null;
  readonly accountManagerId: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

interface PaginationMeta {
  readonly total: number;
  readonly page: number;
  readonly limit: number;
  readonly totalPages: number;
}

const TIER_CONFIG: Record<
  string,
  { readonly variant: "purple" | "blue" | "gray"; readonly label: string; readonly description: string }
> = {
  premium: { variant: "purple", label: "Premium", description: "Premium" },
  standard: { variant: "blue", label: "Standard", description: "Standard" },
  basic: { variant: "gray", label: "Basic", description: "Basic" },
} as const;

const TIER_FILTER_OPTIONS = ["all", "premium", "standard", "basic"] as const;

const PAGE_LIMIT = 12;

/* -- Page Component -------------------------------------------------------- */

export default function ClientsPage() {
  const [search, setSearch] = React.useState("");
  const [tierFilter, setTierFilter] = React.useState<string>("all");
  const [page, setPage] = React.useState(1);

  const [clients, setClients] = React.useState<readonly ClientRow[]>([]);
  const [meta, setMeta] = React.useState<PaginationMeta | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // Debounced search value to avoid hammering the API on every keystroke
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Reset to page 1 when search or tier filter changes
  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, tierFilter]);

  // Fetch clients from the API
  React.useEffect(() => {
    let cancelled = false;

    async function fetchClients() {
      setIsLoading(true);
      setError(null);

      try {
        const params: Record<string, string | number | boolean | undefined> = {
          page,
          limit: PAGE_LIMIT,
          search: debouncedSearch || undefined,
          tier: tierFilter !== "all" ? tierFilter : undefined,
        };

        const response = await apiGet<ClientRow[]>("/api/clients", params);

        if (cancelled) return;

        if (response.success && response.data) {
          setClients(response.data);
          setMeta(
            response.meta
              ? {
                  total: response.meta.total ?? 0,
                  page: response.meta.page ?? page,
                  limit: response.meta.limit ?? PAGE_LIMIT,
                  totalPages: Math.ceil((response.meta.total ?? 0) / (response.meta.limit ?? PAGE_LIMIT)),
                }
              : null,
          );
        } else {
          setError(response.error ?? "Failed to fetch clients");
          setClients([]);
          setMeta(null);
        }
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "An unexpected error occurred");
        setClients([]);
        setMeta(null);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    fetchClients();

    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, tierFilter, page]);

  // Summary stats derived from the current page of results
  const totalClients = meta?.total ?? 0;
  const avgConversion =
    clients.length > 0
      ? Math.round(
          clients.reduce((sum, c) => sum + parseConversionRate(c.conversionRate), 0) /
            clients.length,
        )
      : 0;
  const totalRevenue = clients.reduce(
    (sum, c) => sum + parseNumeric(c.totalOrderValue),
    0,
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <Users className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Clients
            </h1>
            <p className="text-sm text-secondary">
              Manage client relationships and track engagement
            </p>
          </div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent/10">
                <Building2 className="h-4 w-4 text-accent" />
              </div>
              <div>
                <p className="text-xs text-muted">Total Clients</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-12 mt-0.5" />
                ) : (
                  <p className="font-display text-xl font-bold text-foreground">
                    {totalClients}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-success/10">
                <BarChart3 className="h-4 w-4 text-success" />
              </div>
              <div>
                <p className="text-xs text-muted">Avg Conversion Rate</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-14 mt-0.5" />
                ) : (
                  <p className="font-display text-xl font-bold text-foreground">
                    {avgConversion}%
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-warning/10">
                <Star className="h-4 w-4 text-warning" />
              </div>
              <div>
                <p className="text-xs text-muted">Total Revenue</p>
                {isLoading ? (
                  <Skeleton className="h-7 w-16 mt-0.5" />
                ) : (
                  <p className="font-display text-xl font-bold text-foreground">
                    {formatRevenue(totalRevenue)}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search + Filter */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex-1 min-w-[240px] max-w-md">
          <Input
            placeholder="Search clients, contacts, email..."
            icon={<Search className="h-4 w-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {TIER_FILTER_OPTIONS.map((tier) => (
            <Button
              key={tier}
              variant={tierFilter === tier ? "primary" : "ghost"}
              size="sm"
              onClick={() => setTierFilter(tier)}
              className={tierFilter !== tier ? "text-secondary" : ""}
            >
              {tier === "all" ? "All Tiers" : capitalise(tier)}
            </Button>
          ))}
        </div>
        <Badge variant="gray" className="ml-auto">
          {isLoading ? "..." : `${totalClients} client${totalClients !== 1 ? "s" : ""}`}
        </Badge>
      </div>

      {/* Error State */}
      {error && !isLoading ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <AlertCircle className="h-8 w-8 text-error mb-3" />
          <p className="text-sm font-medium text-foreground">
            Failed to load clients
          </p>
          <p className="mt-1 text-xs text-muted max-w-md">{error}</p>
          <Button
            variant="ghost"
            size="sm"
            className="mt-4"
            onClick={() => { setError(null); setPage(1); }}
          >
            Try again
          </Button>
        </div>
      ) : isLoading ? (
        /* Loading Skeletons */
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[200px] rounded-lg" />
          ))}
        </div>
      ) : clients.length === 0 ? (
        /* Empty State */
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <Building2 className="h-8 w-8 text-muted mb-3" />
          <p className="text-sm font-medium text-foreground">
            No clients found
          </p>
          <p className="mt-1 text-xs text-muted">
            Try adjusting your search or filter criteria
          </p>
        </div>
      ) : (
        /* Client Grid */
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {clients.map((client) => (
              <ClientCard key={client.id} client={client} />
            ))}
          </div>

          {/* Pagination */}
          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="ghost"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>
              <span className="text-xs text-muted px-3">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="ghost"
                size="sm"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* -- Client Card ----------------------------------------------------------- */

function ClientCard({ client }: { readonly client: ClientRow }) {
  const tierKey = (client.tier ?? "standard").toLowerCase();
  const tierConfig = TIER_CONFIG[tierKey] ?? TIER_CONFIG["standard"]!;

  const conversionRate = parseConversionRate(client.conversionRate);
  const totalOrderValue = parseNumeric(client.totalOrderValue);

  return (
    <Card interactive>
      <CardContent className="p-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <UserAvatar name={client.companyName} size="md" />
            <div className="min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {client.companyName}
              </p>
              <p className="text-xs text-muted truncate">
                {[client.city, client.state].filter(Boolean).join(", ") || client.country || "No location"}
              </p>
            </div>
          </div>
          <Badge variant={tierConfig.variant} size="sm">
            {tierConfig.label}
          </Badge>
        </div>

        {/* Contact */}
        <div className="flex flex-col gap-1 mb-3">
          <div className="flex items-center gap-2 text-xs text-secondary">
            <Users className="h-3 w-3 text-muted shrink-0" />
            <span className="truncate">
              {client.contactName ?? "No contact"}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-secondary">
            <Mail className="h-3 w-3 text-muted shrink-0" />
            <span className="truncate">
              {client.contactEmail ?? "No email"}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-2 rounded-lg bg-bg-secondary/50 p-2.5">
          <div className="text-center">
            <p className="text-xs text-muted">RFQs</p>
            <p className="text-sm font-semibold text-foreground">
              {client.totalRfqs}
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted">Conv.</p>
            <p
              className={cn(
                "text-sm font-semibold",
                conversionRate >= 85
                  ? "text-success"
                  : conversionRate >= 70
                  ? "text-warning"
                  : "text-error",
              )}
            >
              {conversionRate}%
            </p>
          </div>
          <div className="text-center">
            <p className="text-xs text-muted">Revenue</p>
            <p className="text-sm font-semibold text-foreground">
              {formatRevenue(totalOrderValue)}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1 text-xs text-muted">
            {client.isActive ? (
              <>
                <TrendingUp className="h-3 w-3 text-success" />
                <span>Active</span>
              </>
            ) : (
              <span className="text-error">Inactive</span>
            )}
          </div>
          <span className="text-xs text-muted">
            {client.lastRfqAt
              ? `Last: ${formatRelativeTime(client.lastRfqAt)}`
              : "No RFQs yet"}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

/* -- Helpers --------------------------------------------------------------- */

function parseConversionRate(value: string | null): number {
  if (!value) return 0;
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? 0 : Math.round(parsed);
}

function parseNumeric(value: string | null): number {
  if (!value) return 0;
  const parsed = parseFloat(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatRevenue(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    return `$${(amount / 1_000).toFixed(0)}K`;
  }
  return `$${amount.toFixed(0)}`;
}

function capitalise(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const diffHr = Math.floor(diffMs / (1000 * 60 * 60));
  if (diffHr < 1) return "Just now";
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths}mo ago`;
}
