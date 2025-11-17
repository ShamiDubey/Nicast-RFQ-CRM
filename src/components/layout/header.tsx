"use client";

import * as React from "react";
import Link from "next/link";
import { Search, Bell, ChevronRight, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { UserMenu } from "@/components/layout/user-menu";

/* ── Breadcrumb ─────────────────────────────────────────────────────────── */

export interface BreadcrumbItem {
  readonly label: string;
  readonly href?: string;
}

interface BreadcrumbProps {
  readonly items: readonly BreadcrumbItem[];
}

function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1">
      {items.map((item, index) => {
        const isLast = index === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${index}`}>
            {index > 0 ? (
              <ChevronRight className="h-3.5 w-3.5 text-muted shrink-0" />
            ) : null}
            {isLast ? (
              <span className="text-sm font-medium text-foreground truncate">
                {item.label}
              </span>
            ) : (
              <span className="text-sm text-muted truncate hover:text-secondary transition-colors duration-200">
                {item.label}
              </span>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}

/* ── Props ──────────────────────────────────────────────────────────────── */

export interface HeaderProps {
  readonly breadcrumbs?: readonly BreadcrumbItem[];
  readonly user: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
    readonly avatarUrl?: string | null;
  };
  readonly notificationCount?: number;
  readonly onSignOut?: () => void;
  /** Callback to toggle mobile sidebar */
  readonly onMenuToggle?: () => void;
}

/* ── Component ──────────────────────────────────────────────────────────── */

export function Header({
  breadcrumbs = [],
  user,
  notificationCount = 0,
  onSignOut,
  onMenuToggle,
}: HeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-30 flex h-header items-center gap-4",
        "border-b border-[var(--border)] bg-bg-primary/80 glass",
        "px-4 md:px-6"
      )}
    >
      {/* Left: Hamburger (mobile only) + Breadcrumbs */}
      <div className="flex flex-1 items-center gap-3 min-w-0">
        {/* Hamburger menu — visible below lg */}
        <button
          type="button"
          onClick={onMenuToggle}
          className={cn(
            "flex h-10 w-10 items-center justify-center rounded-md lg:hidden",
            "text-muted hover:text-foreground hover:bg-bg-surface",
            "transition-colors duration-200 shrink-0"
          )}
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {breadcrumbs.length > 0 ? (
          <Breadcrumb items={breadcrumbs} />
        ) : null}
      </div>

      {/* Center / Right: Actions */}
      <div className="flex items-center gap-2">
        {/* Search */}
        <div className="hidden w-[240px] md:block">
          <Input
            placeholder="Search..."
            icon={<Search className="h-4 w-4" />}
            className="h-[36px] bg-bg-secondary/60"
          />
        </div>

        {/* Mobile search button */}
        <Button
          variant="ghost"
          size="icon-sm"
          className="md:hidden"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </Button>

        {/* Notifications */}
        <Link href="/notifications">
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {notificationCount > 0 ? (
              <span
                className={cn(
                  "absolute -right-0.5 -top-0.5",
                  "flex h-[18px] min-w-[18px] items-center justify-center",
                  "rounded-full bg-error px-1",
                  "text-[10px] font-semibold text-white",
                  "border-2 border-bg-primary"
                )}
              >
                {notificationCount > 99 ? "99+" : notificationCount}
              </span>
            ) : null}
          </Button>
        </Link>

        {/* Separator */}
        <div className="mx-1 h-6 w-px bg-[var(--border)]" />

        {/* User Menu */}
        <UserMenu user={user} onSignOut={onSignOut} />
      </div>
    </header>
  );
}

export { Breadcrumb };
