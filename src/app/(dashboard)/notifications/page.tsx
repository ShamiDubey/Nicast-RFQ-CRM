"use client";

import * as React from "react";
import {
  Bell,
  Mail,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Filter,
  Check,
  DollarSign,
  UserPlus,
  RotateCcw,
  Inbox,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { apiGet, apiPatch } from "@/lib/api-client";

/* -- Types ----------------------------------------------------------------- */

type NotificationType =
  | "new_rfq"
  | "action_required"
  | "sla_warning"
  | "sla_breach"
  | "completed"
  | "assignment"
  | "cost_approval";

interface Notification {
  readonly id: string;
  readonly type: NotificationType;
  readonly title: string;
  readonly body: string;
  readonly rfqNumber: string | null;
  readonly timestamp: string;
  readonly read: boolean;
}

interface ApiNotification {
  readonly id: string;
  readonly userId: string;
  readonly rfqId: string | null;
  readonly channel: string;
  readonly status: string;
  readonly subject: string | null;
  readonly body: string;
  readonly sentAt: string | null;
  readonly deliveredAt: string | null;
  readonly readAt: string | null;
  readonly failedAt: string | null;
  readonly failureReason: string | null;
  readonly externalId: string | null;
  readonly retryCount: string;
  readonly metadata: Record<string, unknown> | null;
  readonly createdAt: string;
}

interface NotificationsResponse {
  readonly notifications: readonly ApiNotification[];
  readonly unreadCount: number;
}

type FilterType =
  | "all"
  | "new_rfq"
  | "action_required"
  | "sla_warning"
  | "sla_breach"
  | "completed"
  | "assignment"
  | "cost_approval";

type ReadFilter = "all" | "unread" | "read";

/* -- Helpers --------------------------------------------------------------- */

function inferNotificationType(raw: ApiNotification): NotificationType {
  const meta = raw.metadata;
  if (meta && typeof meta.type === "string") {
    const t = meta.type as string;
    const valid: readonly string[] = [
      "new_rfq",
      "action_required",
      "sla_warning",
      "sla_breach",
      "completed",
      "assignment",
      "cost_approval",
    ];
    if (valid.includes(t)) return t as NotificationType;
  }

  // Fallback: infer from subject/body keywords
  const text = `${raw.subject ?? ""} ${raw.body}`.toLowerCase();
  if (text.includes("sla breach") || text.includes("sla breached"))
    return "sla_breach";
  if (text.includes("sla warning")) return "sla_warning";
  if (text.includes("action required") || text.includes("needs your review"))
    return "action_required";
  if (text.includes("assigned to you") || text.includes("assignment"))
    return "assignment";
  if (text.includes("cost") && text.includes("approv"))
    return "cost_approval";
  if (text.includes("completed") || text.includes("digest"))
    return "completed";
  if (text.includes("new rfq") || text.includes("rfq received"))
    return "new_rfq";

  return "new_rfq";
}

function toNotification(raw: ApiNotification): Notification {
  const meta = raw.metadata;
  const rfqNumber =
    typeof meta?.rfqNumber === "string" ? meta.rfqNumber : null;

  return {
    id: raw.id,
    type: inferNotificationType(raw),
    title: raw.subject ?? "Notification",
    body: raw.body,
    rfqNumber,
    timestamp: raw.createdAt,
    read: raw.readAt !== null,
  };
}

/* -- Page Component -------------------------------------------------------- */

export default function NotificationsPage() {
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [typeFilter, setTypeFilter] = React.useState<FilterType>("all");
  const [readFilter, setReadFilter] = React.useState<ReadFilter>("all");
  const [notifications, setNotifications] = React.useState<
    readonly Notification[]
  >([]);
  const [markingRead, setMarkingRead] = React.useState<ReadonlySet<string>>(
    new Set(),
  );
  const [markingAllRead, setMarkingAllRead] = React.useState(false);

  const fetchNotifications = React.useCallback(async () => {
    try {
      setError(null);
      const response = await apiGet<NotificationsResponse>(
        "/api/notifications",
      );
      if (response.success && response.data) {
        const mapped = response.data.notifications.map(toNotification);
        setNotifications(mapped);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load notifications";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const filteredNotifications = React.useMemo(() => {
    return notifications.filter((n) => {
      if (typeFilter !== "all" && n.type !== typeFilter) return false;
      if (readFilter === "unread" && n.read) return false;
      if (readFilter === "read" && !n.read) return false;
      return true;
    });
  }, [notifications, typeFilter, readFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleMarkAsRead(id: string) {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
    setMarkingRead((prev) => new Set([...prev, id]));

    try {
      await apiPatch(`/api/notifications/${id}/read`);
    } catch {
      // Revert on failure
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: false } : n)),
      );
    } finally {
      setMarkingRead((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  }

  async function handleMarkAllRead() {
    const previousNotifications = notifications;

    // Optimistic update
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setMarkingAllRead(true);

    try {
      await apiPatch("/api/notifications/read-all");
    } catch {
      // Revert on failure
      setNotifications(previousNotifications);
    } finally {
      setMarkingAllRead(false);
    }
  }

  if (isLoading) {
    return <NotificationsSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <Bell className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Notifications
            </h1>
            <p className="text-sm text-secondary">
              Recent alerts, updates, and action items
            </p>
          </div>
        </div>
        <Card>
          <CardContent className="p-12 text-center">
            <AlertCircle className="h-10 w-10 mx-auto text-error mb-3" />
            <p className="text-sm text-error mb-1 font-medium">
              Failed to load notifications
            </p>
            <p className="text-xs text-muted mb-4">{error}</p>
            <Button
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setIsLoading(true);
                fetchNotifications();
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
            <Bell className="h-5 w-5 text-accent" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-foreground">
              Notifications
            </h1>
            <p className="text-sm text-secondary">
              Recent alerts, updates, and action items
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {unreadCount > 0 ? (
            <Badge variant="purple" dot>
              {unreadCount} unread
            </Badge>
          ) : null}
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markingAllRead}
          >
            <Check className="h-3.5 w-3.5" />
            {markingAllRead ? "Marking..." : "Mark All Read"}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex overflow-x-auto flex-nowrap items-center gap-2 pb-1 md:flex-wrap md:overflow-visible">
        <div className="flex items-center gap-1 mr-2">
          <Filter className="h-4 w-4 text-muted" />
          <span className="text-xs text-muted">Filter:</span>
        </div>

        {/* Type Filters */}
        <FilterChip
          label="All"
          active={typeFilter === "all"}
          onClick={() => setTypeFilter("all")}
        />
        <FilterChip
          label="New RFQ"
          active={typeFilter === "new_rfq"}
          onClick={() => setTypeFilter("new_rfq")}
        />
        <FilterChip
          label="Action Required"
          active={typeFilter === "action_required"}
          onClick={() => setTypeFilter("action_required")}
        />
        <FilterChip
          label="SLA Warning"
          active={typeFilter === "sla_warning"}
          onClick={() => setTypeFilter("sla_warning")}
        />
        <FilterChip
          label="SLA Breach"
          active={typeFilter === "sla_breach"}
          onClick={() => setTypeFilter("sla_breach")}
        />
        <FilterChip
          label="Completed"
          active={typeFilter === "completed"}
          onClick={() => setTypeFilter("completed")}
        />
        <FilterChip
          label="Assignment"
          active={typeFilter === "assignment"}
          onClick={() => setTypeFilter("assignment")}
        />

        <span className="text-faint mx-1">|</span>

        {/* Read/Unread Filter */}
        <FilterChip
          label="All"
          active={readFilter === "all"}
          onClick={() => setReadFilter("all")}
        />
        <FilterChip
          label="Unread"
          active={readFilter === "unread"}
          onClick={() => setReadFilter("unread")}
        />
        <FilterChip
          label="Read"
          active={readFilter === "read"}
          onClick={() => setReadFilter("read")}
        />
      </div>

      {/* Result count */}
      <Badge variant="gray">
        {filteredNotifications.length} notification
        {filteredNotifications.length !== 1 ? "s" : ""}
      </Badge>

      {/* Notification List */}
      {filteredNotifications.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Inbox className="h-10 w-10 mx-auto text-muted mb-3" />
            <p className="text-sm text-muted">
              No notifications match your filters
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 gap-1.5"
              onClick={() => {
                setTypeFilter("all");
                setReadFilter("all");
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filters
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="flex flex-col gap-2">
          {filteredNotifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onMarkRead={handleMarkAsRead}
              isMarking={markingRead.has(notification.id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* -- Notification Item ----------------------------------------------------- */

const TYPE_CONFIG: Record<
  NotificationType,
  {
    readonly icon: React.ElementType;
    readonly badge: string;
    readonly badgeVariant:
      | "red"
      | "yellow"
      | "green"
      | "blue"
      | "purple"
      | "gray";
    readonly iconColor: string;
    readonly iconBg: string;
  }
> = {
  new_rfq: {
    icon: Mail,
    badge: "NEW RFQ",
    badgeVariant: "blue",
    iconColor: "text-info",
    iconBg: "bg-info/10",
  },
  action_required: {
    icon: AlertTriangle,
    badge: "ACTION REQUIRED",
    badgeVariant: "yellow",
    iconColor: "text-warning",
    iconBg: "bg-warning/10",
  },
  sla_warning: {
    icon: Clock,
    badge: "SLA WARNING",
    badgeVariant: "yellow",
    iconColor: "text-warning",
    iconBg: "bg-warning/10",
  },
  sla_breach: {
    icon: AlertTriangle,
    badge: "SLA BREACH",
    badgeVariant: "red",
    iconColor: "text-error",
    iconBg: "bg-error/10",
  },
  completed: {
    icon: CheckCircle2,
    badge: "COMPLETED",
    badgeVariant: "green",
    iconColor: "text-success",
    iconBg: "bg-success/10",
  },
  assignment: {
    icon: UserPlus,
    badge: "ASSIGNED",
    badgeVariant: "purple",
    iconColor: "text-accent",
    iconBg: "bg-accent/10",
  },
  cost_approval: {
    icon: DollarSign,
    badge: "COST APPROVED",
    badgeVariant: "green",
    iconColor: "text-success",
    iconBg: "bg-success/10",
  },
} as const;

function NotificationItem({
  notification,
  onMarkRead,
  isMarking,
}: {
  readonly notification: Notification;
  readonly onMarkRead: (id: string) => void;
  readonly isMarking: boolean;
}) {
  const config = TYPE_CONFIG[notification.type];
  const Icon = config.icon;

  const timeAgo = getTimeAgo(notification.timestamp);

  return (
    <Card
      className={cn(
        "transition-all duration-200",
        !notification.read && "border-accent/20 bg-accent/[0.02]",
      )}
    >
      <CardContent className="p-4">
        <div className="flex gap-3">
          <div
            className={cn(
              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
              config.iconBg,
            )}
          >
            <Icon className={cn("h-4 w-4", config.iconColor)} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <Badge variant={config.badgeVariant} size="sm">
                {config.badge}
              </Badge>
              {notification.rfqNumber ? (
                <span className="text-xs font-mono text-muted">
                  {notification.rfqNumber}
                </span>
              ) : null}
              {!notification.read ? (
                <span className="h-2 w-2 rounded-full bg-accent" />
              ) : null}
              <span className="text-2xs text-muted ml-auto shrink-0">
                {timeAgo}
              </span>
            </div>
            <p className="text-sm font-medium text-foreground mb-0.5">
              {notification.title}
            </p>
            <p className="text-xs text-secondary leading-relaxed">
              {notification.body}
            </p>
          </div>
          {!notification.read ? (
            <Button
              variant="ghost"
              size="icon-sm"
              className="shrink-0 mt-1"
              onClick={() => onMarkRead(notification.id)}
              disabled={isMarking}
              title="Mark as read"
            >
              <Check className="h-3.5 w-3.5" />
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

/* -- Filter Chip ----------------------------------------------------------- */

function FilterChip({
  label,
  active,
  onClick,
}: {
  readonly label: string;
  readonly active: boolean;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0",
        "transition-all duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active
          ? "bg-accent-muted text-accent"
          : "text-muted hover:bg-bg-surface hover:text-foreground",
      )}
    >
      {label}
    </button>
  );
}

/* -- Time Ago Helper ------------------------------------------------------- */

function getTimeAgo(timestamp: string): string {
  const now = new Date();
  const then = new Date(timestamp);
  const diffMs = now.getTime() - then.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return then.toLocaleDateString("en-IL", { month: "short", day: "numeric" });
}

/* -- Loading Skeleton ------------------------------------------------------ */

function NotificationsSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-2 h-4 w-64" />
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-7 w-20 rounded-md" />
        ))}
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <Skeleton key={i} className="h-[100px] rounded-lg" />
      ))}
    </div>
  );
}
