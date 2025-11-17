"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, Clock, AlertCircle } from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { OverviewTab, type RfqOverviewData } from "@/components/rfqs/detail/overview-tab";
import { TimelineTab, type TimelineEvent } from "@/components/rfqs/detail/timeline-tab";
import { AiAnalysisTab, type AiAnalysisData } from "@/components/rfqs/detail/ai-analysis-tab";
import { CostTab, type CostTabData } from "@/components/rfqs/detail/cost-tab";
import { AuditTab, type AuditEntry } from "@/components/rfqs/detail/audit-tab";
import { ActionButtons } from "@/components/rfqs/detail/action-buttons";
import { apiGet, apiPost, apiPatch } from "@/lib/api-client";
import { cn } from "@/lib/utils";

/* ── API Response Types ───────────────────────────────────────────────── */

interface ApiRfqPart {
  readonly id: string;
  readonly rfqId: string;
  readonly partNumber: string | null;
  readonly partName: string;
  readonly description: string | null;
  readonly material: string | null;
  readonly materialGrade: string | null;
  readonly finish: string | null;
  readonly tolerance: string | null;
  readonly drawingNumber: string | null;
  readonly length: string | null;
  readonly width: string | null;
  readonly height: string | null;
  readonly weight: string | null;
  readonly dimensionUnit: string | null;
  readonly weightUnit: string | null;
  readonly quantity: number;
  readonly unitPrice: string | null;
  readonly totalPrice: string | null;
  readonly processType: string | null;
  readonly heatTreatment: string | null;
  readonly testingRequirements: string | null;
  readonly parsedSpecs: Record<string, unknown> | null;
  readonly sortOrder: number;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface ApiAttachment {
  readonly id: string;
  readonly rfqId: string;
  readonly fileName: string;
  readonly fileType: string;
  readonly mimeType: string;
  readonly fileSizeBytes: number;
  readonly s3Key: string;
  readonly s3Bucket: string;
  readonly rfqPartId: string | null;
  readonly uploadedBy: string | null;
  readonly description: string | null;
  readonly createdAt: string;
}

interface ApiTimelineEvent {
  readonly id: string;
  readonly rfqId: string;
  readonly eventType: string;
  readonly title: string;
  readonly description: string | null;
  readonly actorId: string | null;
  readonly actorName: string | null;
  readonly metadata: Record<string, unknown> | null;
  readonly fromStatus: string | null;
  readonly toStatus: string | null;
  readonly createdAt: string;
}

interface ApiCostSheet {
  readonly id: string;
  readonly rfqId: string;
  readonly version: number;
  readonly materialCost: string;
  readonly materialDescription: string | null;
  readonly machiningCost: string;
  readonly labourCost: string;
  readonly overheadCost: string;
  readonly heatTreatmentCost: string;
  readonly surfaceTreatmentCost: string;
  readonly testingCost: string;
  readonly packagingCost: string;
  readonly transportCost: string;
  readonly subtotal: string;
  readonly marginPercent: string;
  readonly marginAmount: string;
  readonly totalCost: string;
  readonly lineItems: Record<string, unknown>[] | null;
  readonly isAiGenerated: boolean;
  readonly aiModel: string | null;
  readonly aiConfidence: string | null;
  readonly notes: string | null;
  readonly createdBy: string | null;
  readonly createdAt: string;
}

interface ApiDecision {
  readonly id: string;
  readonly rfqId: string;
  readonly outcome: string;
  readonly reason: string;
  readonly comments: string | null;
  readonly decidedBy: string;
  readonly aiRecommendation: string | null;
  readonly aiConfidenceScore: string | null;
  readonly aiReasoningData: Record<string, unknown> | null;
  readonly agreedWithAi: string | null;
  readonly costSheetId: string | null;
  readonly metadata: Record<string, unknown> | null;
  readonly createdAt: string;
}

interface ApiRfqDetail {
  readonly id: string;
  readonly rfqNumber: string;
  readonly subject: string;
  readonly description: string | null;
  readonly status: string;
  readonly priority: string;
  readonly clientId: string;
  readonly clientName: string | null;
  readonly clientEmail: string | null;
  readonly assignedTo: string | null;
  readonly assigneeName: string | null;
  readonly createdBy: string | null;
  readonly sourceEmailId: string | null;
  readonly sourceEmailFrom: string | null;
  readonly sourceEmailDate: string | null;
  readonly parsedData: Record<string, unknown> | null;
  readonly aiConfidenceScore: string | null;
  readonly totalParts: number | null;
  readonly estimatedValue: string | null;
  readonly finalQuotedValue: string | null;
  readonly slaDeadline: string | null;
  readonly slaBreached: boolean;
  readonly completedAt: string | null;
  readonly rejectedAt: string | null;
  readonly rejectionReason: string | null;
  readonly tags: string[] | null;
  readonly metadata: Record<string, unknown> | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly parts: readonly ApiRfqPart[];
  readonly attachments: readonly ApiAttachment[];
  readonly timeline: readonly ApiTimelineEvent[];
  readonly costs: readonly ApiCostSheet[];
  readonly decisions: readonly ApiDecision[];
}

/* ── Tab Styling ───────────────────────────────────────────────────────── */

const TAB_ITEMS = [
  { value: "overview", label: "Overview" },
  { value: "timeline", label: "Timeline" },
  { value: "ai-analysis", label: "AI Analysis" },
  { value: "cost", label: "Cost" },
  { value: "audit", label: "Audit" },
] as const;

/* ── Status Display Mapping ───────────────────────────────────────────── */

const STATUS_DISPLAY: Record<string, string> = {
  email_received: "Email Received",
  parsing: "Parsing",
  pending_client_input: "Pending Client Input",
  marketing_review: "Marketing Review",
  qnpd_quotation: "QNPD Quotation",
  admin_review: "Admin Review",
  changes_requested: "Changes Requested",
  completed: "Completed",
  rejected: "Rejected",
  on_hold: "On Hold",
};

/** Map DB enum status to the label used by ActionButtons component */
function getDisplayStatus(dbStatus: string): string {
  return STATUS_DISPLAY[dbStatus] ?? dbStatus;
}

/* ── Timeline Event Type Mapping ─────────────────────────────────────── */

const TIMELINE_TYPE_MAP: Record<string, TimelineEvent["type"]> = {
  created: "email_received",
  status_changed: "status_change",
  assigned: "assigned",
  reassigned: "assigned",
  comment_added: "comment",
  attachment_uploaded: "email_received",
  cost_sheet_created: "cost_submitted",
  cost_sheet_revised: "cost_submitted",
  decision_made: "status_change",
  ai_recommendation: "ai_analysis",
  client_contacted: "quote_sent",
  escalated: "sla_warning",
  sla_warning: "sla_warning",
  sla_breached: "sla_breach",
};

/* ── Data Transformers ────────────────────────────────────────────────── */

function transformOverview(rfq: ApiRfqDetail): RfqOverviewData {
  const parsed = rfq.parsedData ?? {};

  // Build part name from the first part or subject
  const firstPart = rfq.parts[0];
  const partName = firstPart?.partName ?? rfq.subject;

  // Build dimensions from first part
  const dims: string[] = [];
  if (firstPart?.length) dims.push(`L:${firstPart.length}`);
  if (firstPart?.width) dims.push(`W:${firstPart.width}`);
  if (firstPart?.height) dims.push(`H:${firstPart.height}`);
  const dimensionStr = dims.length > 0
    ? `${dims.join(" x ")} ${firstPart?.dimensionUnit ?? "mm"}`
    : (parsed.dimensions as string) ?? "N/A";

  // Build certifications from parsed data or parts
  const certifications: string[] = Array.isArray(parsed.certifications)
    ? (parsed.certifications as string[])
    : [];

  // Build AI flags from parsed data
  const aiFlags: string[] = Array.isArray(parsed.aiFlags)
    ? (parsed.aiFlags as string[])
    : Array.isArray(parsed.ai_flags)
    ? (parsed.ai_flags as string[])
    : [];

  // Format attachments
  const attachments = rfq.attachments.map((att) => ({
    name: att.fileName,
    size: formatFileSize(att.fileSizeBytes),
    type: formatFileType(att.fileType, att.mimeType),
  }));

  return {
    id: rfq.rfqNumber,
    partName,
    client: rfq.clientName ?? "Unknown Client",
    clientContact: (parsed.clientContact as string) ?? rfq.assigneeName ?? "N/A",
    clientEmail: rfq.clientEmail ?? rfq.sourceEmailFrom ?? "N/A",
    status: getDisplayStatus(rfq.status),
    priority: rfq.priority as RfqOverviewData["priority"],
    material: firstPart?.material ?? (parsed.material as string) ?? "N/A",
    specification: (parsed.specification as string) ?? firstPart?.drawingNumber ?? "N/A",
    dimensions: dimensionStr,
    quantity: firstPart?.quantity ?? rfq.totalParts ?? 0,
    surfaceFinish: firstPart?.finish ?? (parsed.surfaceFinish as string) ?? "N/A",
    certifications,
    deliveryTerms: (parsed.deliveryTerms as string) ?? "N/A",
    costEstimate: rfq.estimatedValue != null ? Number(rfq.estimatedValue) : null,
    currency: "$",
    attachments,
    aiFlags,
    notes: rfq.description ?? (parsed.notes as string) ?? "",
  };
}

function transformTimeline(events: readonly ApiTimelineEvent[]): readonly TimelineEvent[] {
  return events.map((evt) => ({
    id: evt.id,
    type: TIMELINE_TYPE_MAP[evt.eventType] ?? "status_change",
    title: evt.title,
    description: evt.description ?? "",
    actor: evt.actorName ?? "System",
    timestamp: evt.createdAt,
    metadata: evt.metadata
      ? Object.fromEntries(
          Object.entries(evt.metadata)
            .filter(([, v]) => v != null && typeof v !== "object")
            .map(([k, v]) => [k, String(v)])
        )
      : undefined,
  }));
}

function transformAiAnalysis(rfq: ApiRfqDetail): AiAnalysisData {
  const parsed = rfq.parsedData ?? {};
  const aiAnalysis = (parsed.aiAnalysis ?? parsed.ai_analysis ?? {}) as Record<string, unknown>;
  const feasibilityData = (aiAnalysis.feasibility ?? parsed.feasibility ?? {}) as Record<string, unknown>;
  const costEstimateData = (aiAnalysis.costEstimate ?? parsed.costEstimate ?? {}) as Record<string, unknown>;
  const priorityData = (aiAnalysis.priorityReasoning ?? parsed.priorityReasoning ?? {}) as Record<string, unknown>;

  // Build feasibility factors
  const rawFactors = Array.isArray(feasibilityData.factors)
    ? (feasibilityData.factors as Array<Record<string, unknown>>)
    : [];
  const factors = rawFactors.map((f) => ({
    label: String(f.label ?? ""),
    status: (f.status ?? "pass") as "pass" | "warn" | "fail",
    detail: String(f.detail ?? ""),
  }));

  // Build cost breakdown
  const rawBreakdown = Array.isArray(costEstimateData.breakdown)
    ? (costEstimateData.breakdown as Array<Record<string, unknown>>)
    : [];
  const breakdown = rawBreakdown.map((b) => ({
    category: String(b.category ?? ""),
    amount: Number(b.amount ?? 0),
  }));

  // Build similar RFQs from similar search or parsed data
  const rawSimilar = Array.isArray(aiAnalysis.similarRfqs)
    ? (aiAnalysis.similarRfqs as Array<Record<string, unknown>>)
    : Array.isArray(parsed.similarRfqs)
    ? (parsed.similarRfqs as Array<Record<string, unknown>>)
    : [];
  const similarRfqs = rawSimilar.map((s) => ({
    id: String(s.id ?? s.rfqNumber ?? ""),
    partName: String(s.partName ?? s.subject ?? ""),
    client: String(s.client ?? s.clientName ?? ""),
    similarity: Number(s.similarity ?? 0),
    finalCost: Number(s.finalCost ?? s.finalQuotedValue ?? 0),
    outcome: (s.outcome ?? s.status ?? "completed") as "completed" | "rejected",
  }));

  // Build priority reasons
  const rawReasons = Array.isArray(priorityData.reasons)
    ? (priorityData.reasons as string[])
    : [];

  // Convert AI confidence from 0-1 scale to 0-100
  const rawConfidence = Number(feasibilityData.score ?? rfq.aiConfidenceScore ?? 0);
  const confidencePercent = rawConfidence > 1 ? rawConfidence : Math.round(rawConfidence * 100);

  return {
    feasibility: {
      score: confidencePercent,
      verdict: (feasibilityData.verdict ?? (confidencePercent >= 70 ? "feasible" : confidencePercent >= 40 ? "conditional" : "not-feasible")) as "feasible" | "conditional" | "not-feasible",
      factors: factors.length > 0
        ? factors
        : [{ label: "AI Confidence", status: "pass" as const, detail: `Score: ${confidencePercent}%` }],
    },
    costEstimate: {
      low: Number(costEstimateData.low ?? 0),
      mid: Number(costEstimateData.mid ?? rfq.estimatedValue ?? 0),
      high: Number(costEstimateData.high ?? 0),
      currency: "INR",
      breakdown: breakdown.length > 0 ? breakdown : buildBreakdownFromCosts(rfq.costs),
      confidence: Number(costEstimateData.confidence ? (Number(costEstimateData.confidence) > 1 ? costEstimateData.confidence : Number(costEstimateData.confidence) * 100) : confidencePercent),
    },
    similarRfqs,
    priorityReasoning: {
      assignedPriority: rfq.priority as "critical" | "high" | "medium" | "low",
      reasons: rawReasons.length > 0
        ? rawReasons
        : [`Priority set to ${rfq.priority}`],
      clientTier: String(priorityData.clientTier ?? "Standard"),
      materialComplexity: (priorityData.materialComplexity ?? "medium") as "high" | "medium" | "low",
      volumeImpact: (priorityData.volumeImpact ?? "medium") as "high" | "medium" | "low",
    },
    lastUpdated: rfq.updatedAt,
  };
}

function buildBreakdownFromCosts(costs: readonly ApiCostSheet[]): readonly { readonly category: string; readonly amount: number }[] {
  if (costs.length === 0) return [];
  const latest = costs[0]!;
  const items: { category: string; amount: number }[] = [];
  if (Number(latest.materialCost) > 0) items.push({ category: "Raw Material", amount: Number(latest.materialCost) });
  if (Number(latest.machiningCost) > 0) items.push({ category: "Machining", amount: Number(latest.machiningCost) });
  if (Number(latest.labourCost) > 0) items.push({ category: "Labour", amount: Number(latest.labourCost) });
  if (Number(latest.heatTreatmentCost) > 0) items.push({ category: "Heat Treatment", amount: Number(latest.heatTreatmentCost) });
  if (Number(latest.testingCost) > 0) items.push({ category: "Testing & Certification", amount: Number(latest.testingCost) });
  if (Number(latest.packagingCost) > 0) items.push({ category: "Packaging", amount: Number(latest.packagingCost) });
  if (Number(latest.transportCost) > 0) items.push({ category: "Transport", amount: Number(latest.transportCost) });
  if (Number(latest.overheadCost) > 0) items.push({ category: "Overhead", amount: Number(latest.overheadCost) });
  if (Number(latest.surfaceTreatmentCost) > 0) items.push({ category: "Surface Treatment", amount: Number(latest.surfaceTreatmentCost) });
  return items;
}

function transformCostData(costs: readonly ApiCostSheet[], decisions: readonly ApiDecision[], userRole: CostTabData["role"]): CostTabData {
  // Map cost sheets to CostVersion format
  const versions = costs.map((cost) => {
    // Determine status from decisions that reference this cost sheet
    const relevantDecision = decisions.find((d) => d.costSheetId === cost.id);
    let status: "pending" | "approved" | "rejected" | "revision-requested" = "pending";
    if (relevantDecision) {
      if (relevantDecision.outcome === "approved") status = "approved";
      else if (relevantDecision.outcome === "rejected") status = "rejected";
      else if (relevantDecision.outcome === "changes_requested") status = "revision-requested";
    }

    // Build line items from the jsonb column or from structured cost fields
    const lineItems = Array.isArray(cost.lineItems)
      ? cost.lineItems.map((li, idx) => ({
          id: String((li as Record<string, unknown>).id ?? `line-${idx}`),
          description: String((li as Record<string, unknown>).description ?? ""),
          quantity: Number((li as Record<string, unknown>).quantity ?? 1),
          unitPrice: Number((li as Record<string, unknown>).unitPrice ?? 0),
          total: Number((li as Record<string, unknown>).total ?? 0),
        }))
      : buildLineItemsFromCostFields(cost);

    return {
      version: cost.version,
      submittedBy: cost.createdBy ?? "Unknown",
      submittedAt: cost.createdAt,
      total: Number(cost.totalCost),
      status,
      reviewerComment: relevantDecision?.comments ?? relevantDecision?.reason ?? undefined,
      lineItems,
    };
  });

  // Latest version is the current one; rest is history
  const currentVersion = versions.length > 0 ? (versions[0] ?? null) : null;
  const history = versions;

  return {
    currentVersion,
    history,
    role: userRole,
  };
}

function buildLineItemsFromCostFields(cost: ApiCostSheet) {
  const items: { id: string; description: string; quantity: number; unitPrice: number; total: number }[] = [];
  let idx = 0;
  const addIfNonZero = (desc: string, amount: string) => {
    const val = Number(amount);
    if (val > 0) {
      items.push({ id: `field-${idx++}`, description: desc, quantity: 1, unitPrice: val, total: val });
    }
  };
  addIfNonZero(cost.materialDescription ?? "Raw Material", cost.materialCost);
  addIfNonZero("Machining", cost.machiningCost);
  addIfNonZero("Labour", cost.labourCost);
  addIfNonZero("Overhead", cost.overheadCost);
  addIfNonZero("Heat Treatment", cost.heatTreatmentCost);
  addIfNonZero("Surface Treatment", cost.surfaceTreatmentCost);
  addIfNonZero("Testing & Certification", cost.testingCost);
  addIfNonZero("Packaging", cost.packagingCost);
  addIfNonZero("Transport", cost.transportCost);
  return items;
}

function transformAuditEntries(timeline: readonly ApiTimelineEvent[]): readonly AuditEntry[] {
  return timeline.map((evt) => {
    // Map timeline event types to audit actions
    const actionMap: Record<string, AuditEntry["action"]> = {
      created: "edit",
      status_changed: "status_change",
      assigned: "assign",
      reassigned: "assign",
      comment_added: "edit",
      attachment_uploaded: "edit",
      cost_sheet_created: "edit",
      cost_sheet_revised: "edit",
      decision_made: "status_change",
      ai_recommendation: "view",
      client_contacted: "export",
      escalated: "status_change",
      sla_warning: "view",
      sla_breached: "view",
    };

    const fieldChanges: { field: string; oldValue: string; newValue: string }[] = [];
    if (evt.fromStatus && evt.toStatus) {
      fieldChanges.push({
        field: "status",
        oldValue: getDisplayStatus(evt.fromStatus),
        newValue: getDisplayStatus(evt.toStatus),
      });
    }

    return {
      id: evt.id,
      action: actionMap[evt.eventType] ?? "view",
      actor: evt.actorName ?? "System",
      actorRole: evt.actorId ? "user" : "system",
      timestamp: evt.createdAt,
      ipAddress: "—",
      details: evt.description ?? evt.title,
      fieldChanges: fieldChanges.length > 0 ? fieldChanges : undefined,
    };
  });
}

/* ── Helpers ───────────────────────────────────────────────────────────── */

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatFileType(fileType: string, mimeType: string): string {
  const typeMap: Record<string, string> = {
    email_original: "Email",
    drawing_pdf: "PDF",
    drawing_cad: "CAD",
    specification: "Spec",
    cost_sheet: "Excel",
    quotation: "PDF",
    purchase_order: "Excel",
    delivery_note: "PDF",
    other: "File",
  };
  if (typeMap[fileType]) return typeMap[fileType]!;
  if (mimeType.includes("pdf")) return "PDF";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "Excel";
  if (mimeType.includes("image")) return "Image";
  return "File";
}

function formatCreatedDate(iso: string): string {
  const date = new Date(iso);
  return date.toLocaleDateString("en-IL", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function computeSlaInfo(rfq: ApiRfqDetail): { text: string; isBreached: boolean } | null {
  if (!rfq.slaDeadline) return null;

  if (rfq.slaBreached) {
    const deadlineDate = new Date(rfq.slaDeadline);
    const now = new Date();
    const diffMs = now.getTime() - deadlineDate.getTime();
    const diffHours = (diffMs / (1000 * 60 * 60)).toFixed(1);
    return { text: `SLA breached by ${diffHours}h`, isBreached: true };
  }

  const deadlineDate = new Date(rfq.slaDeadline);
  const now = new Date();
  const remaining = deadlineDate.getTime() - now.getTime();
  if (remaining <= 0) {
    return { text: "SLA breached", isBreached: true };
  }
  const hoursLeft = (remaining / (1000 * 60 * 60)).toFixed(1);
  return { text: `SLA: ${hoursLeft}h remaining`, isBreached: false };
}

/* ── Action Mapping ───────────────────────────────────────────────────── */

/** Map the action string from ActionButtons to the correct API call */
const STATUS_ACTION_MAP: Record<string, string> = {
  advance_to_marketing: "marketing_review",
  advance_to_qnpd: "qnpd_quotation",
  request_client_info: "pending_client_input",
  submit_for_review: "admin_review",
  return_to_marketing: "marketing_review",
  reopen: "marketing_review",
  revise_quotation: "qnpd_quotation",
  return_to_marketing_from_changes: "marketing_review",
  accept_negotiation: "completed",
  send_for_revision: "qnpd_quotation",
  resume_from_hold: "marketing_review",
};

/** Actions that go through the approve-final endpoint (PDF + email + completion) */
const APPROVE_FINAL_ACTIONS = new Set([
  "approve_complete",
  "send_to_client",
]);

/** Actions that go through the decisions endpoint (records a formal decision) */
const DECISION_ACTIONS = new Set([
  "reject",
  "request_revision",
]);

/* ── Page Component ────────────────────────────────────────────────────── */

export default function RfqDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const dbRole = (session?.user as { role?: string })?.role ?? "viewer";
  // Map DB role names to ActionButtons component role names
  const roleMap: Record<string, string> = {
    super_admin: "super_admin",
    admin: "admin",
    marketing_lead: "marketing_lead",
    marketing_member: "marketing",
    qnpd_engineer: "qnpd",
    viewer: "viewer",
  };
  const userRole = roleMap[dbRole] ?? "viewer";
  const rfqId = params.id as string;

  const [rfqData, setRfqData] = React.useState<ApiRfqDetail | null>(null);
  const [timelineEvents, setTimelineEvents] = React.useState<readonly ApiTimelineEvent[]>([]);
  const [aiEnrichment, setAiEnrichment] = React.useState<Record<string, unknown> | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [isActioning, setIsActioning] = React.useState(false);

  // Fetch RFQ detail and timeline in parallel
  const fetchData = React.useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const [rfqRes, timelineRes] = await Promise.all([
        apiGet<ApiRfqDetail>(`/api/rfqs/${rfqId}`),
        apiGet<readonly ApiTimelineEvent[]>(`/api/rfqs/${rfqId}/timeline`, { limit: 50, order: "desc" }),
      ]);

      if (rfqRes.data) {
        setRfqData(rfqRes.data);
      }

      if (timelineRes.data) {
        setTimelineEvents(timelineRes.data);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load RFQ";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [rfqId]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Fetch AI enrichment data (feasibility + cost estimate) in background
  const fetchAiData = React.useCallback(async () => {
    if (!rfqData || aiEnrichment) return; // Already fetched or no RFQ
    try {
      const [feasRes, costRes] = await Promise.allSettled([
        apiGet<Record<string, unknown>>(`/api/ai/feasibility/${rfqId}`),
        apiGet<Record<string, unknown>>(`/api/ai/cost-estimate/${rfqId}`),
      ]);

      const enrichment: Record<string, unknown> = {};
      if (feasRes.status === "fulfilled" && feasRes.value.data) {
        enrichment.feasibility = feasRes.value.data;
      }
      if (costRes.status === "fulfilled" && costRes.value.data) {
        enrichment.costEstimate = costRes.value.data;
      }
      if (Object.keys(enrichment).length > 0) {
        setAiEnrichment(enrichment);
      }
    } catch {
      // AI enrichment is best-effort, don't block the page
    }
  }, [rfqId, rfqData, aiEnrichment]);

  // Handle action buttons (approve, reject, status transitions, etc.)
  const handleAction = React.useCallback(
    async (action: string) => {
      if (isActioning) return;
      setIsActioning(true);

      try {
        if (APPROVE_FINAL_ACTIONS.has(action)) {
          // Approve-final: generates PDF, sends email, marks completed
          await apiPost(`/api/rfqs/${rfqId}/approve-final`, {});
        } else if (DECISION_ACTIONS.has(action)) {
          // Decision endpoint: POST /api/rfqs/[id]/decisions
          const outcomeMap: Record<string, string> = {
            reject: "rejected",
            request_revision: "changes_requested",
          };
          const outcome = outcomeMap[action] ?? action;

          await apiPost(`/api/rfqs/${rfqId}/decisions`, {
            outcome,
            reason: `Action: ${action}`,
          });
        } else {
          // Status transition: PATCH /api/rfqs/[id]/status
          const targetStatus = STATUS_ACTION_MAP[action];
          if (targetStatus) {
            await apiPatch(`/api/rfqs/${rfqId}/status`, {
              status: targetStatus,
              reason: `Action: ${action}`,
            });
          }
        }

        // Refresh data after action
        await fetchData();
      } catch (err) {
        const message = err instanceof Error ? err.message : "Action failed";
        // Surface the error briefly - in production this would be a toast
        setError(message);
        setTimeout(() => setError(null), 5000);
      } finally {
        setIsActioning(false);
      }
    },
    [rfqId, isActioning, fetchData],
  );

  if (isLoading) {
    return <DetailSkeleton />;
  }

  if (error && !rfqData) {
    return <ErrorState message={error} onRetry={fetchData} />;
  }

  if (!rfqData) {
    return <ErrorState message="RFQ not found" onRetry={() => router.push("/rfqs")} />;
  }

  // Map DB role to cost tab role for QNPD edit access
  const costTabRole: CostTabData["role"] =
    dbRole === "qnpd_engineer" ? "qnpd" :
    (dbRole === "admin" || dbRole === "super_admin") ? "admin" : "viewer";

  // Transform API data into shapes expected by each tab
  const overviewData = transformOverview(rfqData);
  const displayTimeline = transformTimeline(
    timelineEvents.length > 0 ? timelineEvents : rfqData.timeline,
  );
  // Merge AI enrichment into parsed data for analysis tab
  const enrichedRfq = aiEnrichment
    ? { ...rfqData, parsedData: { ...(rfqData.parsedData ?? {}), ...aiEnrichment } }
    : rfqData;
  const aiAnalysisData = transformAiAnalysis(enrichedRfq);
  const costData = transformCostData(rfqData.costs, rfqData.decisions, costTabRole);
  const auditEntries = transformAuditEntries(
    timelineEvents.length > 0 ? timelineEvents : rfqData.timeline,
  );
  const slaInfo = computeSlaInfo(rfqData);

  return (
    <div className="flex flex-col gap-6">
      {/* Error Banner */}
      {error ? (
        <div className="flex items-center gap-2 rounded-lg border border-error/30 bg-error/5 px-4 py-3">
          <AlertCircle className="h-4 w-4 text-error shrink-0" />
          <p className="text-sm text-error">{error}</p>
        </div>
      ) : null}

      {/* Top Bar */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => router.push("/rfqs")}
            className="mt-1"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-foreground">
                {rfqData.rfqNumber}
              </h1>
              <Badge
                variant={
                  rfqData.status === "completed"
                    ? "green"
                    : rfqData.status === "rejected"
                    ? "red"
                    : "yellow"
                }
                dot
              >
                {getDisplayStatus(rfqData.status)}
              </Badge>
              <Badge
                variant={
                  rfqData.priority === "critical"
                    ? "red"
                    : rfqData.priority === "high"
                    ? "yellow"
                    : rfqData.priority === "medium"
                    ? "blue"
                    : "gray"
                }
              >
                {rfqData.priority.charAt(0).toUpperCase() + rfqData.priority.slice(1)}
              </Badge>
            </div>
            <p className="mt-1 text-sm text-secondary">
              {rfqData.subject} - {rfqData.clientName ?? "Unknown Client"}
            </p>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
              <Clock className="h-3 w-3" />
              <span>Created {formatCreatedDate(rfqData.createdAt)}</span>
              {slaInfo ? (
                <>
                  <span className="text-[var(--border)]">|</span>
                  <span className={slaInfo.isBreached ? "text-error font-medium" : "text-warning font-medium"}>
                    {slaInfo.text}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <ActionButtons
          status={getDisplayStatus(rfqData.status) as "Marketing Review"}
          role={userRole as "admin"}
          onAction={handleAction}
        />
      </div>

      <Separator />

      {/* Tabs */}
      <Tabs.Root defaultValue="overview" onValueChange={(val) => { if (val === "ai-analysis") fetchAiData(); }}>
        <Tabs.List className="flex overflow-x-auto border-b border-[var(--border)] gap-0 -mb-px">
          {TAB_ITEMS.map((tab) => (
            <Tabs.Trigger
              key={tab.value}
              value={tab.value}
              className={cn(
                "relative px-4 py-2.5 text-sm font-medium whitespace-nowrap",
                "transition-all duration-200",
                "text-muted hover:text-foreground",
                "data-[state=active]:text-accent",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                "after:absolute after:bottom-0 after:left-0 after:right-0 after:h-0.5",
                "after:bg-transparent after:transition-colors",
                "data-[state=active]:after:bg-accent"
              )}
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <div className="mt-6">
          <Tabs.Content value="overview">
            <OverviewTab data={overviewData} />
          </Tabs.Content>

          <Tabs.Content value="timeline">
            <TimelineTab events={displayTimeline} />
          </Tabs.Content>

          <Tabs.Content value="ai-analysis">
            <AiAnalysisTab data={aiAnalysisData} />
          </Tabs.Content>

          <Tabs.Content value="cost">
            <CostTab data={costData} rfqId={rfqId} onCostSubmitted={fetchData} />
          </Tabs.Content>

          <Tabs.Content value="audit">
            <AuditTab entries={auditEntries} isAuthorized />
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </div>
  );
}

/* ── Loading Skeleton ──────────────────────────────────────────────────── */

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-4">
        <Skeleton className="h-8 w-8 rounded-md" />
        <div>
          <Skeleton className="h-8 w-48" />
          <Skeleton className="mt-2 h-4 w-72" />
          <Skeleton className="mt-1.5 h-3 w-56" />
        </div>
      </div>
      <Skeleton className="h-px w-full" />
      <Skeleton className="h-10 w-96" />
      <div className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-[400px] rounded-lg lg:col-span-2" />
        <Skeleton className="h-[400px] rounded-lg" />
      </div>
    </div>
  );
}

/* ── Error State ───────────────────────────────────────────────────────── */

function ErrorState({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-error/10 mb-4">
        <AlertCircle className="h-6 w-6 text-error" />
      </div>
      <p className="text-sm font-medium text-foreground">{message}</p>
      <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
        Try Again
      </Button>
    </div>
  );
}
