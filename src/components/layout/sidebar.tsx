"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Kanban,
  ListChecks,
  Users,
  BarChart3,
  Settings,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Calculator,
  Bell,
  User,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";
import { Tooltip, TooltipProvider } from "@/components/ui/tooltip";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";

/* ── Navigation Items ───────────────────────────────────────────────────── */

interface NavItem {
  readonly label: string;
  readonly href: string;
  readonly icon: React.ElementType;
  readonly adminOnly?: boolean;
  /** If set, only these roles (mapped from DB) see this item */
  readonly allowedRoles?: readonly string[];
}

const NAV_ITEMS: readonly NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Pipeline", href: "/pipeline", icon: Kanban, allowedRoles: ["super_admin", "admin", "marketing_lead"] },
  { label: "RFQ Library", href: "/rfqs", icon: ListChecks },
  { label: "Marketing", href: "/marketing", icon: Megaphone, allowedRoles: ["super_admin", "admin", "marketing_lead", "marketing_member"] },
  { label: "QNPD", href: "/qnpd", icon: Calculator, allowedRoles: ["super_admin", "admin", "qnpd_engineer"] },
  { label: "Clients", href: "/clients", icon: Users, allowedRoles: ["super_admin", "admin", "marketing_lead"] },
  { label: "Reports", href: "/reports", icon: BarChart3, allowedRoles: ["super_admin", "admin"] },
  { label: "Notifications", href: "/notifications", icon: Bell },
  { label: "Profile", href: "/profile", icon: User },
  { label: "Settings", href: "/settings", icon: Settings, adminOnly: true },
] as const;

/* ── Props ──────────────────────────────────────────────────────────────── */

export interface SidebarProps {
  readonly user: {
    readonly name: string;
    readonly role: string;
    readonly avatarUrl?: string | null;
  };
  readonly collapsed: boolean;
  readonly onToggleCollapse: () => void;
  /** Mobile overlay open state (below lg breakpoint) */
  readonly isOpen?: boolean;
  /** Callback to close mobile overlay */
  readonly onClose?: () => void;
}

/* ── Component ──────────────────────────────────────────────────────────── */

export function Sidebar({
  user,
  collapsed,
  onToggleCollapse,
  isOpen = false,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  const isAdmin = user.role === "admin" || user.role === "super_admin";

  const filteredNav = NAV_ITEMS.filter((item) => {
    if (item.adminOnly && !isAdmin) return false;
    if (item.allowedRoles && !item.allowedRoles.includes(user.role)) return false;
    return true;
  });

  // Close mobile sidebar on route change
  React.useEffect(() => {
    if (isOpen && onClose) {
      onClose();
    }
    // Only trigger on pathname change, not on isOpen/onClose reference changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <TooltipProvider delayDuration={0}>
      {/* ── Mobile backdrop ─────────────────────────────────────────── */}
      <div
        className={cn(
          "fixed inset-0 z-40 bg-black/60 transition-opacity duration-200 lg:hidden",
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* ── Sidebar panel ───────────────────────────────────────────── */}
      <aside
        className={cn(
          /* Base styles */
          "fixed left-0 top-0 z-50 flex h-screen flex-col",
          "border-r border-[var(--border)] bg-bg-secondary",

          /* Desktop: normal collapsed/expanded behavior */
          "lg:z-40 lg:translate-x-0 lg:transition-all lg:duration-200 lg:ease-out",
          collapsed ? "lg:w-sidebar-collapsed" : "lg:w-sidebar",

          /* Mobile: slide-in overlay from left */
          "w-[280px] transition-transform duration-200 ease-out lg:transition-all",
          isOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        {/* ── Logo + Mobile Close ─────────────────────────────────── */}
        <div className="flex h-header items-center gap-3 border-b border-[var(--border)] px-4">
          <div
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center",
              "rounded-md bg-accent text-white font-display font-bold text-sm"
            )}
          >
            N
          </div>
          {/* On mobile: always show title. On desktop: show when not collapsed */}
          <span
            className={cn(
              "font-display text-md font-semibold text-foreground truncate",
              "lg:block",
              collapsed ? "lg:hidden" : ""
            )}
          >
            Nicast
          </span>

          {/* Mobile close button */}
          <button
            type="button"
            onClick={onClose}
            className={cn(
              "ml-auto flex h-8 w-8 items-center justify-center rounded-md lg:hidden",
              "text-muted hover:text-foreground hover:bg-bg-surface",
              "transition-colors duration-200"
            )}
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Navigation ────────────────────────────────────────────── */}
        <ScrollArea className="flex-1 py-3">
          <nav className="flex flex-col gap-0.5 px-2">
            {filteredNav.map((item) => {
              const isActive =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;

              const linkContent = (
                <Link
                  href={item.href}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-md px-3",
                    /* Touch target: min 44px tall */
                    "min-h-[44px] py-2",
                    "text-sm font-medium",
                    "transition-all duration-200 ease-out",
                    isActive
                      ? "bg-accent-muted text-accent"
                      : "text-secondary hover:bg-bg-surface hover:text-foreground",
                    /* On desktop collapsed: center icon */
                    collapsed ? "lg:justify-center lg:px-0" : ""
                  )}
                >
                  {/* Active indicator bar */}
                  {isActive ? (
                    <span
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[3px] rounded-r-full bg-accent -ml-2"
                    />
                  ) : null}

                  <Icon
                    className={cn(
                      /* Touch target: min 24px icon area */
                      "h-6 w-6 shrink-0",
                      "transition-colors duration-200",
                      isActive
                        ? "text-accent"
                        : "text-muted group-hover:text-foreground"
                    )}
                  />
                  {/* On mobile: always show label. On desktop: only when expanded */}
                  <span
                    className={cn(
                      "truncate",
                      "lg:block",
                      collapsed ? "lg:hidden" : ""
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );

              /* On desktop collapsed: show tooltip */
              if (collapsed) {
                return (
                  <Tooltip key={item.href} content={item.label} side="right">
                    {linkContent}
                  </Tooltip>
                );
              }

              return (
                <React.Fragment key={item.href}>
                  {linkContent}
                </React.Fragment>
              );
            })}
          </nav>
        </ScrollArea>

        {/* ── Collapse Toggle (desktop only) ──────────────────────── */}
        <Separator />

        <div className="hidden lg:block px-2 py-2">
          <Tooltip
            content={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            side="right"
          >
            <button
              type="button"
              onClick={onToggleCollapse}
              className={cn(
                "flex w-full items-center gap-3 rounded-md px-3 py-2",
                "text-sm text-muted",
                "transition-all duration-200 ease-out",
                "hover:bg-bg-surface hover:text-foreground",
                collapsed ? "justify-center px-0" : ""
              )}
            >
              {collapsed ? (
                <ChevronRight className="h-[18px] w-[18px] shrink-0" />
              ) : (
                <>
                  <ChevronLeft className="h-[18px] w-[18px] shrink-0" />
                  <span className="truncate">Collapse</span>
                </>
              )}
            </button>
          </Tooltip>
        </div>

        {/* ── User Info ─────────────────────────────────────────────── */}
        <Separator />

        <div
          className={cn(
            "flex items-center gap-3 px-4 py-3",
            /* On desktop collapsed: center avatar */
            collapsed ? "lg:justify-center lg:px-2" : ""
          )}
        >
          <UserAvatar
            name={user.name}
            src={user.avatarUrl}
            size="sm"
          />
          {/* On mobile: always show user info. On desktop: only when expanded */}
          <div
            className={cn(
              "flex flex-col overflow-hidden",
              "lg:flex",
              collapsed ? "lg:hidden" : ""
            )}
          >
            <span className="truncate text-sm font-medium text-foreground">
              {user.name}
            </span>
            <span className="truncate text-2xs text-muted capitalize">
              {user.role.replace(/_/g, " ")}
            </span>
          </div>
        </div>
      </aside>
    </TooltipProvider>
  );
}
