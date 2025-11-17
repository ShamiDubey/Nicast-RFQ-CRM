/**
 * Email processing job — runs inline in the Gmail webhook/IMAP handler.
 * Now calls AI parser to extract structured fields and create rfq_parts.
 * Integrates AI priority scoring and smart assignment after RFQ creation.
 */

import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { processedEmails, rfqs, rfqParts, rfqTimeline, clients } from "@/lib/db/schema";
import { startSLATimers } from "@/lib/sla/engine";
import { dispatchAsync, type EmailParseJobData } from "@/lib/queue/dispatcher";
import { processEmbeddingJob } from "./generate-embedding";
import { processNotificationJob } from "./send-notification";
import { generateRFQNumber } from "@/lib/rfq/numbering";
import type { PriorityScorerInput } from "@/lib/ai/modules/priority-scorer";
import type { SmartAssignmentInput } from "@/lib/ai/modules/smart-assignment";

// ── AI Integration Handlers (fire-and-forget) ──────────────────────────────

async function runPriorityScoring(input: PriorityScorerInput): Promise<void> {
  const { scorePriority } = await import("@/lib/ai/modules/priority-scorer");
  const result = await scorePriority(input, "email_parse_job");

  await db
    .update(rfqs)
    .set({ priority: result.assessment.priority })
    .where(eq(rfqs.id, input.rfqId));

  console.info(
    `[EmailParse] AI priority scored RFQ ${input.rfqId}: ${result.assessment.priority} (score=${result.assessment.score})`,
  );
}

async function runSmartAssignment(input: SmartAssignmentInput): Promise<void> {
  const { recommendAssignment } = await import("@/lib/ai/modules/smart-assignment");
  const result = await recommendAssignment(input, "email_parse_job");

  const { recommendedUserId, recommendedUserName } = result.recommendation;

  await db
    .update(rfqs)
    .set({ assignedTo: recommendedUserId })
    .where(eq(rfqs.id, input.rfqId));

  await db.insert(rfqTimeline).values({
    rfqId: input.rfqId,
    eventType: "assigned",
    title: "Auto-assigned via AI",
    description: `Smart assignment recommended ${recommendedUserName} (confidence: ${(result.recommendation.confidenceScore * 100).toFixed(0)}%).`,
    actorName: "System",
    metadata: {
      source: "smart_assignment",
      assignedTo: recommendedUserId,
      assignedToName: recommendedUserName,
      confidenceScore: result.recommendation.confidenceScore,
      candidateCount: result.recommendation.candidates.length,
    },
  });

  console.info(
    `[EmailParse] AI auto-assigned RFQ ${input.rfqId} to ${recommendedUserName}`,
  );
}

// ── Main Processor ──────────────────────────────────────────────────────────

export async function processEmailParseJob(
  data: EmailParseJobData,
): Promise<void> {
  const { messageId, from, subject, body, receivedAt, attachments } = data;

  console.info(`[EmailParse] Processing email: ${messageId} from ${from}`);

  // Step 1: Check for duplicate
  const existing = await db
    .select({ id: processedEmails.id })
    .from(processedEmails)
    .where(eq(processedEmails.messageId, messageId))
    .limit(1);

  if (existing.length > 0) {
    console.info(`[EmailParse] Duplicate email skipped: ${messageId}`);
    return;
  }

  // Step 2: Record in processed_emails as "parsing"
  const emailRecord = await db
    .insert(processedEmails)
    .values({
      messageId,
      fromAddress: from,
      toAddress: data.to,
      ccAddresses: data.cc,
      subject,
      receivedAt: new Date(receivedAt),
      status: "parsing",
      rawHeaders: data.rawHeaders,
      bodyPreview: body.slice(0, 500),
    })
    .returning({ id: processedEmails.id });

  const processedEmailId = emailRecord[0]?.id;
  if (!processedEmailId) {
    throw new Error("Failed to insert processed email record");
  }

  // Step 3: Call AI parser to extract structured data
  let parsedData: Record<string, unknown> = {
    subject,
    senderEmail: from,
    body,
    attachmentCount: attachments.length,
  };
  let aiParts: Array<{
    partName: string;
    partNumber?: string;
    material?: string;
    materialGrade?: string;
    quantity?: number;
    finish?: string;
    tolerance?: string;
    processType?: string;
    heatTreatment?: string;
    testingRequirements?: string;
    weight?: number;
  }> = [];
  let aiConfidence = 0;
  let clientNameFromAI: string | null = null;
  let contactPhoneFromAI: string | null = null;

  try {
    const { parseEmail } = await import("@/lib/ai/modules/email-parser");
    const aiResult = await parseEmail({
      emailSubject: subject,
      emailBody: body,
      fromAddress: from,
      attachmentNames: attachments.map((a) => a.filename),
    });

    const p = aiResult.parsed;
    parsedData = {
      ...parsedData,
      aiParsed: true,
      clientName: p.clientName,
      contactName: p.contactName,
      contactPhone: p.contactPhone,
      deliveryRequirements: p.deliveryRequirements,
      specialInstructions: p.specialInstructions,
      tags: p.tags,
      confidenceScore: p.confidenceScore,
      totalPartsDetected: p.totalParts,
      model: aiResult.model,
    };

    aiParts = p.parts.map((part) => ({
      partName: part.partName,
      partNumber: part.partNumber ?? undefined,
      material: part.material ?? undefined,
      materialGrade: part.materialGrade ?? undefined,
      quantity: part.quantity ?? undefined,
      finish: part.finish ?? undefined,
      tolerance: part.tolerance ?? undefined,
      processType: part.processType ?? undefined,
      heatTreatment: part.heatTreatment ?? undefined,
      testingRequirements: part.testingRequirements ?? undefined,
      weight: part.dimensions?.weight ?? undefined,
    }));

    aiConfidence = p.confidenceScore;
    clientNameFromAI = p.clientName ?? null;
    contactPhoneFromAI = p.contactPhone ?? null;

    console.info(`[EmailParse] AI parsed ${aiParts.length} parts, confidence: ${aiConfidence}`);
  } catch (aiError) {
    const msg = aiError instanceof Error ? aiError.message : String(aiError);
    console.error(`[EmailParse] AI parser failed (will continue with raw data): ${msg}`);
    parsedData.aiError = msg;
  }

  // Step 4: Find or create client
  const senderEmail = extractEmailAddress(from);
  const existingClients = await db
    .select()
    .from(clients)
    .where(eq(clients.contactEmail, senderEmail))
    .limit(1);

  let clientId: string;

  if (existingClients.length > 0 && existingClients[0]) {
    clientId = existingClients[0].id;
  } else {
    const senderName = clientNameFromAI ?? extractSenderName(from);
    const newClientRows = await db
      .insert(clients)
      .values({
        companyName: senderName,
        contactEmail: senderEmail,
        contactName: extractSenderName(from),
        contactPhone: contactPhoneFromAI,
      })
      .returning({ id: clients.id });

    const newClient = newClientRows[0];
    if (!newClient) {
      throw new Error("Failed to create client record");
    }
    clientId = newClient.id;
  }

  // Step 5: Create RFQ record
  const rfqNumber = await generateRFQNumber();
  const rfqSubject = aiParts.length > 0 ? aiParts[0]!.partName : (subject || "Email RFQ");

  const newRfqRows = await db
    .insert(rfqs)
    .values({
      rfqNumber,
      subject: rfqSubject,
      description: body,
      status: aiParts.length > 0 ? "marketing_review" : "email_received",
      priority: "medium",
      clientId,
      sourceEmailId: messageId,
      sourceEmailFrom: from,
      sourceEmailDate: new Date(receivedAt),
      parsedData,
      totalParts: aiParts.length || 0,
      aiConfidenceScore: aiConfidence > 0 ? String(aiConfidence) : null,
    })
    .returning({ id: rfqs.id });

  const rfqId = newRfqRows[0]?.id;
  if (!rfqId) {
    throw new Error("Failed to create RFQ record");
  }

  // Step 6: Create rfq_parts from AI extraction
  if (aiParts.length > 0) {
    for (const part of aiParts) {
      await db.insert(rfqParts).values({
        rfqId,
        partName: part.partName,
        partNumber: part.partNumber ?? null,
        material: part.material ?? null,
        materialGrade: part.materialGrade ?? null,
        quantity: part.quantity ?? 0,
        finish: part.finish ?? null,
        tolerance: part.tolerance ?? null,
        processType: part.processType ?? null,
        heatTreatment: part.heatTreatment ?? null,
        testingRequirements: part.testingRequirements ?? null,
        weight: part.weight ? String(part.weight) : null,
      });
    }
    console.info(`[EmailParse] Created ${aiParts.length} part records for RFQ ${rfqNumber}`);
  }

  // Step 7: Record timeline event
  const actualStatus = aiParts.length > 0 ? "marketing_review" : "email_received";
  await db.insert(rfqTimeline).values({
    rfqId,
    eventType: "status_changed",
    title: "RFQ created from email",
    description: `AI parsed email from ${extractSenderName(from)}. ${aiParts.length} part(s) extracted. Confidence: ${(aiConfidence * 100).toFixed(0)}%.`,
    actorName: "System",
    metadata: {
      source: "email",
      messageId,
      partsExtracted: aiParts.length,
      aiConfidence,
    },
    fromStatus: null,
    toStatus: actualStatus,
  });

  // Step 8: Update processed email
  await db
    .update(processedEmails)
    .set({
      status: "rfq_created",
      processedAt: new Date(),
      rfqId,
    })
    .where(eq(processedEmails.id, processedEmailId));

  // Step 9: Dispatch downstream jobs (fire-and-forget)
  dispatchAsync("generate-embedding", processEmbeddingJob, {
    rfqId,
    contentType: "email_body",
    content: `${rfqSubject}\n\n${body}`,
  });

  dispatchAsync("notify-new-rfq", processNotificationJob, {
    type: "new_rfq" as const,
    rfqId,
  });

  // Step 9b: AI priority scoring (fire-and-forget, replaces hardcoded "medium")
  const clientRecord = existingClients[0];
  const priorityInput: PriorityScorerInput = {
    rfqId,
    subject: rfqSubject,
    description: body,
    clientName: clientRecord?.companyName ?? extractSenderName(from),
    clientTier: clientRecord?.tier ?? undefined,
    totalRfqs: clientRecord?.totalRfqs,
    convertedRfqs: clientRecord?.convertedRfqs,
    conversionRate: clientRecord?.conversionRate ?? undefined,
    totalOrderValue: clientRecord?.totalOrderValue ?? undefined,
    totalParts: aiParts.length,
    sourceEmailDate: receivedAt,
  };

  dispatchAsync("priority-scoring", runPriorityScoring, priorityInput);

  // Step 9c: AI smart assignment for marketing_review RFQs (fire-and-forget)
  if (actualStatus === "marketing_review") {
    const assignmentInput: SmartAssignmentInput = {
      rfqId,
      subject: rfqSubject,
      description: body,
      priority: "medium", // initial priority; scorer runs concurrently
      totalParts: aiParts.length,
      tags: (parsedData.tags as string[] | undefined) ?? [],
      clientId,
    };

    dispatchAsync("smart-assignment", runSmartAssignment, assignmentInput);
  }

  // Step 10: Start SLA timers
  await startSLATimers(rfqId, "marketing_review");

  console.info(`[EmailParse] Successfully created RFQ ${rfqNumber} (${aiParts.length} parts) from ${from}`);
}

// ── Utilities ────────────────────────────────────────────────────────────────

function extractSenderName(from: string): string {
  const nameMatch = from.match(/^"?([^"<]+)"?\s*</);
  if (nameMatch?.[1]) {
    return nameMatch[1].trim();
  }
  const localPart = from.split("@")[0] ?? "Unknown";
  return localPart.charAt(0).toUpperCase() + localPart.slice(1);
}

function extractEmailAddress(from: string): string {
  const emailMatch = from.match(/<([^>]+)>/);
  if (emailMatch?.[1]) {
    return emailMatch[1].toLowerCase();
  }
  return from.toLowerCase().trim();
}
