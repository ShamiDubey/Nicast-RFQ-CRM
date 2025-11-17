import { pgEnum } from "drizzle-orm/pg-core";

// ── User Roles ──────────────────────────────────────────────────────────────
export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "admin",
  "marketing_lead",
  "marketing_member",
  "qnpd_engineer",
  "viewer",
]);

// ── RFQ Status ──────────────────────────────────────────────────────────────
export const rfqStatusEnum = pgEnum("rfq_status", [
  "email_received",
  "parsing",
  "pending_client_input",
  "marketing_review",
  "qnpd_quotation",
  "admin_review",
  "changes_requested",
  "negotiation",
  "completed",
  "rejected",
  "on_hold",
]);

// ── RFQ Priority ────────────────────────────────────────────────────────────
export const rfqPriorityEnum = pgEnum("rfq_priority", [
  "low",
  "medium",
  "high",
  "critical",
]);

// ── Attachment Type ─────────────────────────────────────────────────────────
export const attachmentTypeEnum = pgEnum("attachment_type", [
  "email_original",
  "drawing_pdf",
  "drawing_cad",
  "specification",
  "cost_sheet",
  "quotation",
  "purchase_order",
  "delivery_note",
  "other",
]);

// ── Timeline Event Type ─────────────────────────────────────────────────────
export const timelineEventTypeEnum = pgEnum("timeline_event_type", [
  "created",
  "status_changed",
  "assigned",
  "reassigned",
  "comment_added",
  "attachment_uploaded",
  "cost_sheet_created",
  "cost_sheet_revised",
  "decision_made",
  "ai_recommendation",
  "client_contacted",
  "escalated",
  "sla_warning",
  "sla_breached",
]);

// ── Decision Outcome ────────────────────────────────────────────────────────
export const decisionOutcomeEnum = pgEnum("decision_outcome", [
  "approved",
  "rejected",
  "changes_requested",
  "escalated",
]);

// ── AI Module ───────────────────────────────────────────────────────────────
export const aiModuleEnum = pgEnum("ai_module", [
  "email_parser",
  "cost_estimator",
  "similar_rfq_finder",
  "decision_recommender",
  "document_analyzer",
  "client_classifier",
]);

// ── Notification Channel ────────────────────────────────────────────────────
export const notificationChannelEnum = pgEnum("notification_channel", [
  "email",
  "telegram",
  "in_app",
  "sms",
]);

// ── Notification Status ─────────────────────────────────────────────────────
export const notificationStatusEnum = pgEnum("notification_status", [
  "pending",
  "sent",
  "delivered",
  "failed",
  "read",
]);

// ── Order Status ────────────────────────────────────────────────────────────
export const orderStatusEnum = pgEnum("order_status", [
  "confirmed",
  "in_production",
  "quality_check",
  "dispatched",
  "delivered",
  "cancelled",
]);

// ── Audit Action ────────────────────────────────────────────────────────────
export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "login",
  "logout",
  "export",
  "import",
  "approve",
  "reject",
  "escalate",
]);

// ── Processed Email Status ──────────────────────────────────────────────────
export const processedEmailStatusEnum = pgEnum("processed_email_status", [
  "received",
  "parsing",
  "parsed",
  "rfq_created",
  "duplicate",
  "ignored",
  "error",
]);

// ── Setting Value Type ──────────────────────────────────────────────────────
export const settingValueTypeEnum = pgEnum("setting_value_type", [
  "string",
  "number",
  "boolean",
  "json",
]);
