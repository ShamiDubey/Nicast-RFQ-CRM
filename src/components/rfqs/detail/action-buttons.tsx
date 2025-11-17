"use client";

import * as React from "react";
import {
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Send,
  MessageSquare,
  UserPlus,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";

/* ── Types ─────────────────────────────────────────────────────────────── */

type RfqStatus =
  | "Email Received"
  | "Parsing"
  | "Pending Client Input"
  | "Marketing Review"
  | "QNPD Quotation"
  | "Admin Review"
  | "Changes Requested"
  | "Negotiation"
  | "Completed"
  | "Rejected"
  | "On Hold";

type UserRole = "marketing" | "marketing_lead" | "qnpd" | "admin" | "super_admin" | "viewer";

interface ActionButtonsProps {
  readonly status: RfqStatus;
  readonly role: UserRole;
  readonly onAction?: (action: string) => void;
}

/* ── Action Definitions ────────────────────────────────────────────────── */

interface ActionDef {
  readonly label: string;
  readonly icon: React.ElementType;
  readonly variant: "primary" | "secondary" | "destructive" | "ghost";
  readonly action: string;
}

function getActions(status: RfqStatus, role: UserRole): readonly ActionDef[] {
  const actions: ActionDef[] = [];

  switch (status) {
    case "Email Received":
    case "Parsing":
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Advance to Marketing Review",
          icon: ArrowRight,
          variant: "primary",
          action: "advance_to_marketing",
        });
        actions.push({
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          action: "reject",
        });
      }
      break;

    case "Pending Client Input":
      if (role === "marketing" || role === "marketing_lead" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Move to Marketing Review",
          icon: ArrowRight,
          variant: "primary",
          action: "advance_to_marketing",
        });
      }
      break;

    case "Marketing Review":
      if (role === "marketing" || role === "marketing_lead" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Approve & Send to QNPD",
          icon: ArrowRight,
          variant: "primary",
          action: "advance_to_qnpd",
        });
        actions.push({
          label: "Request Client Info",
          icon: MessageSquare,
          variant: "secondary",
          action: "request_client_info",
        });
      }
      if (role === "marketing_lead" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          action: "reject",
        });
      }
      break;

    case "QNPD Quotation":
      if (role === "qnpd" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Submit for Admin Review",
          icon: Send,
          variant: "primary",
          action: "submit_for_review",
        });
        actions.push({
          label: "Return to Marketing",
          icon: ArrowLeft,
          variant: "secondary",
          action: "return_to_marketing",
        });
      }
      break;

    case "Admin Review":
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Approve & Complete",
          icon: CheckCircle2,
          variant: "primary",
          action: "approve_complete",
        });
        actions.push({
          label: "Request Revision",
          icon: RotateCcw,
          variant: "secondary",
          action: "request_revision",
        });
        actions.push({
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          action: "reject",
        });
      }
      break;

    case "Completed":
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Send Quote to Client",
          icon: Send,
          variant: "primary",
          action: "send_to_client",
        });
        actions.push({
          label: "Reopen",
          icon: RotateCcw,
          variant: "secondary",
          action: "reopen",
        });
      }
      break;

    case "Rejected":
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Reopen",
          icon: RotateCcw,
          variant: "secondary",
          action: "reopen",
        });
      }
      break;

    case "Changes Requested":
      if (role === "qnpd" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Revise Quotation",
          icon: ArrowRight,
          variant: "primary",
          action: "revise_quotation",
        });
      }
      if (role === "marketing" || role === "marketing_lead" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Return to Marketing",
          icon: ArrowLeft,
          variant: "secondary",
          action: "return_to_marketing_from_changes",
        });
      }
      break;

    case "Negotiation":
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Accept & Complete",
          icon: CheckCircle2,
          variant: "primary",
          action: "accept_negotiation",
        });
        actions.push({
          label: "Send for Revision",
          icon: ArrowLeft,
          variant: "secondary",
          action: "send_for_revision",
        });
        actions.push({
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          action: "reject",
        });
      }
      break;

    case "On Hold":
      if (role === "marketing" || role === "marketing_lead" || role === "admin" || role === "super_admin") {
        actions.push({
          label: "Resume to Marketing",
          icon: ArrowRight,
          variant: "primary",
          action: "resume_from_hold",
        });
      }
      if (role === "admin" || role === "super_admin") {
        actions.push({
          label: "Reject",
          icon: XCircle,
          variant: "destructive",
          action: "reject",
        });
      }
      break;
  }

  // Common actions for admin/super_admin
  if (role === "admin" || role === "super_admin") {
    actions.push({
      label: "Reassign",
      icon: UserPlus,
      variant: "ghost",
      action: "reassign",
    });
  }

  return actions;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function ActionButtons({ status, role, onAction }: ActionButtonsProps) {
  const actions = getActions(status, role);

  if (actions.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {actions.map((action) => {
        const Icon = action.icon;
        return (
          <Button
            key={action.action}
            variant={action.variant}
            size="sm"
            className="gap-1.5"
            onClick={() => onAction?.(action.action)}
          >
            <Icon className="h-3.5 w-3.5" />
            {action.label}
          </Button>
        );
      })}
    </div>
  );
}
