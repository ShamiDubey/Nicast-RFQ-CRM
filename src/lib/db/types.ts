import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import type { users } from "./schema/users";
import type { clients } from "./schema/clients";
import type { rfqs } from "./schema/rfqs";
import type { rfqParts } from "./schema/rfq-parts";
import type { rfqAttachments } from "./schema/rfq-attachments";
import type { rfqTimeline } from "./schema/rfq-timeline";
import type { rfqCosts } from "./schema/rfq-costs";
import type { rfqDecisions } from "./schema/rfq-decisions";
import type { rfqEmbeddings } from "./schema/rfq-embeddings";
import type { aiModuleLogs } from "./schema/ai-module-logs";
import type { materialRates } from "./schema/material-rates";
import type { notificationsLog } from "./schema/notifications-log";
import type { auditLog } from "./schema/audit-log";
import type { orders } from "./schema/orders";
import type { holidays } from "./schema/holidays";
import type { processedEmails } from "./schema/processed-emails";
import type { settings } from "./schema/settings";

// ── Users ────────────────────────────────────────────────────────────────────
export type User = InferSelectModel<typeof users>;
export type NewUser = InferInsertModel<typeof users>;

// ── Clients ──────────────────────────────────────────────────────────────────
export type Client = InferSelectModel<typeof clients>;
export type NewClient = InferInsertModel<typeof clients>;

// ── RFQs ─────────────────────────────────────────────────────────────────────
export type Rfq = InferSelectModel<typeof rfqs>;
export type NewRfq = InferInsertModel<typeof rfqs>;

// ── RFQ Parts ────────────────────────────────────────────────────────────────
export type RfqPart = InferSelectModel<typeof rfqParts>;
export type NewRfqPart = InferInsertModel<typeof rfqParts>;

// ── RFQ Attachments ──────────────────────────────────────────────────────────
export type RfqAttachment = InferSelectModel<typeof rfqAttachments>;
export type NewRfqAttachment = InferInsertModel<typeof rfqAttachments>;

// ── RFQ Timeline ─────────────────────────────────────────────────────────────
export type RfqTimelineEvent = InferSelectModel<typeof rfqTimeline>;
export type NewRfqTimelineEvent = InferInsertModel<typeof rfqTimeline>;

// ── RFQ Costs ────────────────────────────────────────────────────────────────
export type RfqCost = InferSelectModel<typeof rfqCosts>;
export type NewRfqCost = InferInsertModel<typeof rfqCosts>;

// ── RFQ Decisions ────────────────────────────────────────────────────────────
export type RfqDecision = InferSelectModel<typeof rfqDecisions>;
export type NewRfqDecision = InferInsertModel<typeof rfqDecisions>;

// ── RFQ Embeddings ───────────────────────────────────────────────────────────
export type RfqEmbedding = InferSelectModel<typeof rfqEmbeddings>;
export type NewRfqEmbedding = InferInsertModel<typeof rfqEmbeddings>;

// ── AI Module Logs ───────────────────────────────────────────────────────────
export type AiModuleLog = InferSelectModel<typeof aiModuleLogs>;
export type NewAiModuleLog = InferInsertModel<typeof aiModuleLogs>;

// ── Material Rates ───────────────────────────────────────────────────────────
export type MaterialRate = InferSelectModel<typeof materialRates>;
export type NewMaterialRate = InferInsertModel<typeof materialRates>;

// ── Notifications Log ────────────────────────────────────────────────────────
export type NotificationLog = InferSelectModel<typeof notificationsLog>;
export type NewNotificationLog = InferInsertModel<typeof notificationsLog>;

// ── Audit Log ────────────────────────────────────────────────────────────────
export type AuditLogEntry = InferSelectModel<typeof auditLog>;
export type NewAuditLogEntry = InferInsertModel<typeof auditLog>;

// ── Orders ───────────────────────────────────────────────────────────────────
export type Order = InferSelectModel<typeof orders>;
export type NewOrder = InferInsertModel<typeof orders>;

// ── Holidays ─────────────────────────────────────────────────────────────────
export type Holiday = InferSelectModel<typeof holidays>;
export type NewHoliday = InferInsertModel<typeof holidays>;

// ── Processed Emails ─────────────────────────────────────────────────────────
export type ProcessedEmail = InferSelectModel<typeof processedEmails>;
export type NewProcessedEmail = InferInsertModel<typeof processedEmails>;

// ── Settings ─────────────────────────────────────────────────────────────────
export type Setting = InferSelectModel<typeof settings>;
export type NewSetting = InferInsertModel<typeof settings>;

// ── Enum value types ─────────────────────────────────────────────────────────
export type UserRole = User["role"];
export type RfqStatus = Rfq["status"];
export type RfqPriority = Rfq["priority"];
export type AttachmentType = RfqAttachment["fileType"];
export type TimelineEventType = RfqTimelineEvent["eventType"];
export type DecisionOutcome = RfqDecision["outcome"];
export type AiModule = AiModuleLog["module"];
export type NotificationChannel = NotificationLog["channel"];
export type NotificationStatus = NotificationLog["status"];
export type OrderStatus = Order["status"];
export type AuditAction = AuditLogEntry["action"];
export type ProcessedEmailStatus = ProcessedEmail["status"];
export type SettingValueType = Setting["valueType"];
