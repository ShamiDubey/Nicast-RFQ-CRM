import type { RfqStatus, UserRole } from "@/lib/db/types";

// ── Valid Transitions Map ────────────────────────────────────────────────────

/**
 * Defines which status transitions are valid and which roles can perform them.
 * Based on PRD Section 5.2 — RFQ Workflow Status Machine.
 *
 * Key:   current status
 * Value: record of { next status → allowed roles }
 */
const TRANSITIONS: Readonly<
  Record<RfqStatus, Readonly<Record<string, readonly UserRole[]>>>
> = {
  email_received: {
    parsing: ["super_admin", "admin"],
    marketing_review: ["super_admin", "admin", "marketing_lead"],
    rejected: ["super_admin", "admin"],
  },
  parsing: {
    pending_client_input: ["super_admin", "admin", "marketing_lead"],
    marketing_review: ["super_admin", "admin", "marketing_lead"],
    rejected: ["super_admin", "admin"],
  },
  pending_client_input: {
    marketing_review: [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
    rejected: ["super_admin", "admin", "marketing_lead"],
    on_hold: ["super_admin", "admin", "marketing_lead"],
  },
  marketing_review: {
    qnpd_quotation: [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
    pending_client_input: [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
    rejected: ["super_admin", "admin", "marketing_lead"],
    on_hold: ["super_admin", "admin", "marketing_lead"],
  },
  qnpd_quotation: {
    admin_review: ["super_admin", "admin", "qnpd_engineer"],
    changes_requested: ["super_admin", "admin", "qnpd_engineer"],
    marketing_review: ["super_admin", "admin", "qnpd_engineer"],
  },
  admin_review: {
    completed: ["super_admin", "admin"],
    negotiation: ["super_admin", "admin"], // quotation sent, client negotiating
    changes_requested: ["super_admin", "admin"],
    rejected: ["super_admin", "admin"],
  },
  negotiation: {
    // Client is negotiating price — can revise or finalize
    qnpd_quotation: ["super_admin", "admin"], // send back for revised quote
    admin_review: ["super_admin", "admin"],    // re-submit after price update
    completed: ["super_admin", "admin"],       // client accepts current price
    rejected: ["super_admin", "admin"],        // negotiation failed
  },
  changes_requested: {
    qnpd_quotation: [
      "super_admin",
      "admin",
      "marketing_lead",
      "qnpd_engineer",
    ],
    marketing_review: [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
  },
  completed: {
    // Reopen: admin can send back to marketing for re-processing
    marketing_review: ["super_admin", "admin"],
  },
  rejected: {
    marketing_review: ["super_admin", "admin"],
  },
  on_hold: {
    marketing_review: [
      "super_admin",
      "admin",
      "marketing_lead",
      "marketing_member",
    ],
    rejected: ["super_admin", "admin"],
  },
};

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Check whether a status transition is valid for a given user role.
 */
export function canTransition(
  currentStatus: RfqStatus,
  nextStatus: RfqStatus,
  userRole: UserRole,
): boolean {
  const allowedNext = TRANSITIONS[currentStatus];
  if (!allowedNext) {
    return false;
  }

  const allowedRoles = allowedNext[nextStatus];
  if (!allowedRoles) {
    return false;
  }

  return allowedRoles.includes(userRole);
}

/**
 * Get all valid next statuses for a given current status and user role.
 */
export function getValidTransitions(
  currentStatus: RfqStatus,
  userRole: UserRole,
): readonly RfqStatus[] {
  const allowedNext = TRANSITIONS[currentStatus];
  if (!allowedNext) {
    return [];
  }

  return Object.entries(allowedNext)
    .filter(([, roles]) => roles.includes(userRole))
    .map(([status]) => status as RfqStatus);
}

/**
 * Get all roles that can perform a specific transition.
 */
export function getTransitionRoles(
  currentStatus: RfqStatus,
  nextStatus: RfqStatus,
): readonly UserRole[] {
  const allowedNext = TRANSITIONS[currentStatus];
  if (!allowedNext) {
    return [];
  }

  return allowedNext[nextStatus] ?? [];
}
