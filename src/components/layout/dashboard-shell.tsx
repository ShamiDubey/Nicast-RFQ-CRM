"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/layout/sidebar";
import { Header, type BreadcrumbItem } from "@/components/layout/header";

/* ── Breadcrumb Generation ──────────────────────────────────────────────── */

const ROUTE_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  pipeline: "Pipeline",
  rfqs: "RFQ Library",
  marketing: "Marketing",
  qnpd: "QNPD",
  clients: "Clients",
  reports: "Reports",
  notifications: "Notifications",
  settings: "Settings",
};

function generateBreadcrumbs(pathname: string): readonly BreadcrumbItem[] {
  const segments = pathname.split("/").filter(Boolean);
  const items: BreadcrumbItem[] = [];

  let currentPath = "";
  for (const segment of segments) {
    currentPath += `/${segment}`;
    const label =
      ROUTE_LABELS[segment] ??
      segment.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    items.push({ label, href: currentPath });
  }

  return items;
}

/* ── Props ──────────────────────────────────────────────────────────────── */

export interface DashboardShellProps {
  readonly user: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
    readonly avatarUrl?: string | null;
  };
  readonly children: React.ReactNode;
}

/* ── Component ──────────────────────────────────────────────────────────── */

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const breadcrumbs = generateBreadcrumbs(pathname);

  // Notification count (fetched from API)
  const [notifCount, setNotifCount] = React.useState(0);
  React.useEffect(() => {
    fetch("/api/notifications?limit=1")
      .then((r) => r.json())
      .then((d) => { if (d.success) setNotifCount(d.data?.unreadCount ?? 0); })
      .catch(() => {});
    const interval = setInterval(() => {
      fetch("/api/notifications?limit=1")
        .then((r) => r.json())
        .then((d) => { if (d.success) setNotifCount(d.data?.unreadCount ?? 0); })
        .catch(() => {});
    }, 60000); // refresh every 60s
    return () => clearInterval(interval);
  }, []);

  // Desktop: expanded/collapsed state (responsive to screen width)
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(true);

  // Mobile: overlay open state (below lg breakpoint)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = React.useState(false);

  React.useEffect(() => {
    const mql = window.matchMedia("(min-width: 1024px)");
    const handler = (e: MediaQueryListEvent | MediaQueryList) => {
      const isDesktop = e.matches;
      setSidebarCollapsed(!isDesktop);
      // Close mobile overlay when resizing to desktop
      if (isDesktop) {
        setIsMobileSidebarOpen(false);
      }
    };
    handler(mql);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, []);

  const handleToggleSidebar = React.useCallback(() => {
    setSidebarCollapsed((prev) => !prev);
  }, []);

  const handleMobileMenuToggle = React.useCallback(() => {
    setIsMobileSidebarOpen((prev) => !prev);
  }, []);

  const handleMobileSidebarClose = React.useCallback(() => {
    setIsMobileSidebarOpen(false);
  }, []);

  const handleSignOut = React.useCallback(() => {
    void import("next-auth/react").then(({ signOut }) => {
      void signOut({ callbackUrl: "/login" });
    });
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebar}
        isOpen={isMobileSidebarOpen}
        onClose={handleMobileSidebarClose}
      />

      {/* Main content area */}
      <div
        className={cn(
          "flex flex-1 flex-col",
          "transition-all duration-200 ease-out",
          /* Mobile: no margin, full width */
          "ml-0",
          /* Desktop: margin tracks sidebar width */
          sidebarCollapsed
            ? "lg:ml-[var(--sidebar-collapsed-width)]"
            : "lg:ml-[var(--sidebar-width)]"
        )}
      >
        <Header
          breadcrumbs={breadcrumbs}
          user={user}
          notificationCount={notifCount}
          onSignOut={handleSignOut}
          onMenuToggle={handleMobileMenuToggle}
        />

        <main className="flex-1 px-4 py-6 md:px-6">{children}</main>
      </div>
    </div>
  );
}
