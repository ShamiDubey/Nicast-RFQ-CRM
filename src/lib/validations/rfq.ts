import { z } from "zod";

// ── Enum Values ──────────────────────────────────────────────────────────────

const rfqStatusValues = [
  "email_received",
  "parsing",
  "pending_client_input",
  "marketing_review",
  "qnpd_quotation",
  "admin_review",
  "changes_requested",
  "completed",
  "rejected",
  "on_hold",
] as const;

const rfqPriorityValues = ["low", "medium", "high", "critical"] as const;

const decisionOutcomeValues = [
  "approved",
  "rejected",
  "changes_requested",
  "escalated",
] as const;

// ── RFQ Part Schema ──────────────────────────────────────────────────────────

export const rfqPartSchema = z.object({
  partNumber: z.string().max(100).optional(),
  partName: z.string().min(1, "Part name is required").max(255),
  description: z.string().optional(),
  material: z.string().max(255).optional(),
  materialGrade: z.string().max(100).optional(),
  finish: z.string().max(255).optional(),
  tolerance: z.string().max(100).optional(),
  drawingNumber: z.string().max(100).optional(),
  length: z.string().optional(),
  width: z.string().optional(),
  height: z.string().optional(),
  weight: z.string().optional(),
  dimensionUnit: z.string().max(10).default("mm"),
  weightUnit: z.string().max(10).default("kg"),
  quantity: z.number().int().positive().default(1),
  processType: z.string().max(100).optional(),
  heatTreatment: z.string().max(255).optional(),
  testingRequirements: z.string().optional(),
  sortOrder: z.number().int().min(0).default(0),
});

// ── Create RFQ ───────────────────────────────────────────────────────────────

export const createRfqSchema = z.object({
  subject: z.string().min(1, "Subject is required").max(500),
  description: z.string().optional(),
  clientId: z.string().uuid("Invalid client ID"),
  priority: z.enum(rfqPriorityValues).default("medium"),
  assignedTo: z.string().uuid("Invalid assignee ID").optional(),
  slaDeadline: z.string().datetime().optional(),
  tags: z.array(z.string()).default([]),
  parts: z.array(rfqPartSchema).default([]),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateRfqInput = z.infer<typeof createRfqSchema>;

// ── RFQ List Query ───────────────────────────────────────────────────────────

export const rfqListQuerySchema = z.object({
  status: z.enum(rfqStatusValues).optional(),
  clientId: z.string().uuid().optional(),
  assignee: z.string().uuid().optional(),
  priority: z.enum(rfqPriorityValues).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  search: z.string().max(200).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export type RfqListQuery = z.infer<typeof rfqListQuerySchema>;

// ── Status Transition ────────────────────────────────────────────────────────

export const statusTransitionSchema = z.object({
  status: z.enum(rfqStatusValues),
  reason: z.string().min(1, "Reason is required").max(1000).optional(),
});

export type StatusTransitionInput = z.infer<typeof statusTransitionSchema>;

// ── Decision ─────────────────────────────────────────────────────────────────

export const createDecisionSchema = z.object({
  outcome: z.enum(decisionOutcomeValues),
  reason: z.string().min(1, "Reason is required").max(2000),
  comments: z.string().max(5000).optional(),
  costSheetId: z.string().uuid().optional(),
  aiRecommendation: z.string().optional(),
  aiConfidenceScore: z.string().optional(),
  aiReasoningData: z.record(z.unknown()).optional(),
  agreedWithAi: z.string().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export type CreateDecisionInput = z.infer<typeof createDecisionSchema>;

// ── Cost Sheet ───────────────────────────────────────────────────────────────

export const createCostSheetSchema = z.object({
  materialCost: z.string().default("0.00"),
  materialDescription: z.string().optional(),
  machiningCost: z.string().default("0.00"),
  labourCost: z.string().default("0.00"),
  overheadCost: z.string().default("0.00"),
  heatTreatmentCost: z.string().default("0.00"),
  surfaceTreatmentCost: z.string().default("0.00"),
  testingCost: z.string().default("0.00"),
  packagingCost: z.string().default("0.00"),
  transportCost: z.string().default("0.00"),
  subtotal: z.string().default("0.00"),
  marginPercent: z.string().default("0.00"),
  marginAmount: z.string().default("0.00"),
  totalCost: z.string().default("0.00"),
  lineItems: z.array(z.record(z.unknown())).optional(),
  isAiGenerated: z.boolean().default(false),
  aiModel: z.string().max(100).optional(),
  aiConfidence: z.string().optional(),
  notes: z.string().optional(),
});

export type CreateCostSheetInput = z.infer<typeof createCostSheetSchema>;

// ── Attachment Upload Request ────────────────────────────────────────────────

const attachmentTypeValues = [
  "email_original",
  "drawing_pdf",
  "drawing_cad",
  "specification",
  "cost_sheet",
  "quotation",
  "purchase_order",
  "delivery_note",
  "other",
] as const;

export const attachmentUploadSchema = z.object({
  fileName: z.string().min(1).max(500),
  fileType: z.enum(attachmentTypeValues),
  mimeType: z.string().min(1).max(100),
  fileSizeBytes: z.number().int().positive().max(100_000_000), // 100 MB max
  description: z.string().optional(),
  rfqPartId: z.string().uuid().optional(),
});

export type AttachmentUploadInput = z.infer<typeof attachmentUploadSchema>;
