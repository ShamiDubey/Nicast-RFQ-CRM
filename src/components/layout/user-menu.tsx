"use client";

import * as React from "react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { User, Settings, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/ui/avatar";

/* ── Props ──────────────────────────────────────────────────────────────── */

export interface UserMenuProps {
  readonly user: {
    readonly name: string;
    readonly email: string;
    readonly role: string;
    readonly avatarUrl?: string | null;
  };
  readonly onSignOut?: () => void;
}

/* ── Menu Item ──────────────────────────────────────────────────────────── */

interface MenuItemProps {
  readonly icon: React.ElementType;
  readonly label: string;
  readonly onClick?: () => void;
  readonly destructive?: boolean;
}

function MenuItem({ icon: Icon, label, onClick, destructive = false }: MenuItemProps) {
  return (
    <DropdownMenu.Item
      className={cn(
        "flex cursor-pointer items-center gap-3 rounded-md px-3 py-2",
        "text-sm outline-none",
        "transition-colors duration-200 ease-out",
        destructive
          ? "text-error hover:bg-error/10 focus:bg-error/10"
          : "text-secondary hover:bg-bg-surface hover:text-foreground focus:bg-bg-surface focus:text-foreground"
      )}
      onSelect={onClick}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span>{label}</span>
    </DropdownMenu.Item>
  );
}

/* ── Component ──────────────────────────────────────────────────────────── */

export function UserMenu({ user, onSignOut }: UserMenuProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={cn(
            "flex items-center gap-2 rounded-md px-2 py-1.5",
            "text-sm text-foreground",
            "transition-all duration-200 ease-out",
            "hover:bg-bg-surface",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          )}
        >
          <UserAvatar name={user.name} src={user.avatarUrl} size="sm" />
          <span className="hidden text-sm font-medium lg:inline-block">
            {user.name}
          </span>
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className={cn(
            "z-50 min-w-[220px] overflow-hidden rounded-lg p-1.5",
            "border border-[var(--border)] bg-bg-elevated",
            "shadow-lg",
            "animate-slide-in-top"
          )}
          sideOffset={8}
          align="end"
        >
          {/* User info header */}
          <div className="px-3 py-2.5 mb-1">
            <p className="text-sm font-medium text-foreground truncate">
              {user.name}
            </p>
            <p className="text-xs text-muted truncate">
              {user.email}
            </p>
          </div>

          <DropdownMenu.Separator className="mx-1 my-1 h-px bg-[var(--border)]" />

          <MenuItem
            icon={User}
            label="Profile"
            onClick={() => {
              /* navigate to profile */
            }}
          />
          <MenuItem
            icon={Settings}
            label="Settings"
            onClick={() => {
              /* navigate to settings */
            }}
          />

          <DropdownMenu.Separator className="mx-1 my-1 h-px bg-[var(--border)]" />

          <MenuItem
            icon={LogOut}
            label="Sign out"
            onClick={onSignOut}
            destructive
          />
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
