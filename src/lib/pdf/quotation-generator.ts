/**
 * Quotation PDF Generator — Serverless compatible.
 *
 * Uses @react-pdf/renderer instead of Puppeteer.
 * Generates professional quotation PDFs matching PRD Section 11.
 */

import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  renderToBuffer,
} from "@react-pdf/renderer";
import { format } from "date-fns";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { settings } from "@/lib/db/schema";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface QuotationData {
  readonly quotationNumber: string;
  readonly quotationDate: Date;
  readonly validityDays: number;
  readonly client: {
    readonly name: string;
    readonly company: string;
    readonly address?: string;
    readonly email: string;
    readonly gstin?: string;
  };
  readonly rfq: {
    readonly rfqNumber: string;
    readonly parts: readonly {
      readonly partName: string;
      readonly partNumber?: string;
      readonly material?: string;
      readonly surfaceFinish?: string;
      readonly toleranceGrade?: string;
      readonly drawingReference?: string;
    }[];
  };
  readonly costs: {
    readonly unitPrice: number;
    readonly quantity: number;
    readonly totalPerMonth: number;
    readonly toolingCost?: number;
    readonly currency: string;
  };
  readonly company: {
    readonly name: string;
    readonly address: string;
    readonly gstin: string;
    readonly contact: string;
    readonly email: string;
    readonly phone: string;
  };
  readonly paymentTerms: string;
  readonly deliveryLeadTime: string;
  readonly termsAndConditions: string;
  /** Internal cost breakdown — only included in the internal copy, never in client copy */
  readonly internalBreakdown?: {
    readonly materialCost?: number;
    readonly machiningCost?: number;
    readonly labourCost?: number;
    readonly toolingCost?: number;
    readonly heatTreatmentCost?: number;
    readonly surfaceTreatmentCost?: number;
    readonly testingCost?: number;
    readonly overheadPercent?: number;
    readonly marginPercent?: number;
    readonly totalBeforeMargin?: number;
  };
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 10,
    paddingTop: 40,
    paddingBottom: 60,
    paddingHorizontal: 40,
    color: "#1a1a2e",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 30,
    paddingBottom: 15,
    borderBottomWidth: 2,
    borderBottomColor: "#6366f1",
  },
  companyName: {
    fontSize: 20,
    fontFamily: "Helvetica-Bold",
    color: "#0a0a0f",
  },
  companyDetails: {
    fontSize: 8,
    color: "#6b6b82",
    lineHeight: 1.5,
  },
  title: {
    fontSize: 16,
    fontFamily: "Helvetica-Bold",
    color: "#6366f1",
    marginBottom: 20,
    textAlign: "center",
  },
  section: {
    marginBottom: 15,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    color: "#0a0a0f",
    marginBottom: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e8",
  },
  row: {
    flexDirection: "row",
    marginBottom: 3,
  },
  label: {
    width: 140,
    fontSize: 9,
    color: "#6b6b82",
  },
  value: {
    flex: 1,
    fontSize: 9,
    color: "#1a1a2e",
  },
  table: {
    marginTop: 8,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f0f0f5",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#e0e0e8",
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f5",
  },
  tableColHeader: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: "#1a1a2e",
  },
  tableCol: {
    fontSize: 9,
    color: "#1a1a2e",
  },
  colPart: { width: "30%" },
  colMaterial: { width: "20%" },
  colQty: { width: "15%", textAlign: "right" },
  colUnit: { width: "15%", textAlign: "right" },
  colTotal: { width: "20%", textAlign: "right" },
  totalRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 8,
    backgroundColor: "#6366f1",
    marginTop: 2,
  },
  totalLabel: {
    flex: 1,
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
  },
  totalValue: {
    width: "20%",
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: "#ffffff",
    textAlign: "right",
  },
  terms: {
    fontSize: 8,
    color: "#6b6b82",
    lineHeight: 1.6,
    marginTop: 10,
  },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 40,
    right: 40,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#e0e0e8",
    paddingTop: 10,
  },
  footerText: {
    fontSize: 7,
    color: "#a0a0b8",
  },
  signatureLine: {
    marginTop: 40,
    borderTopWidth: 1,
    borderTopColor: "#1a1a2e",
    width: 200,
    paddingTop: 4,
  },
  signatureLabel: {
    fontSize: 8,
    color: "#6b6b82",
  },
});

// ── PDF Document ─────────────────────────────────────────────────────────────

function QuotationDocument({ data }: { readonly data: QuotationData }) {
  const validUntil = new Date(data.quotationDate);
  validUntil.setDate(validUntil.getDate() + data.validityDays);
  const currencySymbol = data.costs.currency === "INR" ? "₹" : "$";

  return React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: styles.page },

      // Header
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          View,
          null,
          React.createElement(Text, { style: styles.companyName }, data.company.name),
          React.createElement(
            Text,
            { style: styles.companyDetails },
            `${data.company.address}\nGSTIN: ${data.company.gstin}\n${data.company.phone} | ${data.company.email}`,
          ),
        ),
        React.createElement(
          View,
          { style: { alignItems: "flex-end" } },
          React.createElement(
            Text,
            { style: { fontSize: 8, color: "#6b6b82" } },
            `Quotation #: ${data.quotationNumber}`,
          ),
          React.createElement(
            Text,
            { style: { fontSize: 8, color: "#6b6b82" } },
            `Date: ${format(data.quotationDate, "dd MMM yyyy")}`,
          ),
          React.createElement(
            Text,
            { style: { fontSize: 8, color: "#6b6b82" } },
            `Valid Until: ${format(validUntil, "dd MMM yyyy")}`,
          ),
          React.createElement(
            Text,
            { style: { fontSize: 8, color: "#6b6b82" } },
            `Ref: ${data.rfq.rfqNumber}`,
          ),
        ),
      ),

      // Title
      React.createElement(Text, { style: styles.title }, "QUOTATION"),

      // Client Details
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "To"),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Company"),
          React.createElement(Text, { style: styles.value }, data.client.company),
        ),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Contact"),
          React.createElement(Text, { style: styles.value }, data.client.name),
        ),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Email"),
          React.createElement(Text, { style: styles.value }, data.client.email),
        ),
        data.client.address
          ? React.createElement(
              View,
              { style: styles.row },
              React.createElement(Text, { style: styles.label }, "Address"),
              React.createElement(Text, { style: styles.value }, data.client.address),
            )
          : null,
        data.client.gstin
          ? React.createElement(
              View,
              { style: styles.row },
              React.createElement(Text, { style: styles.label }, "GSTIN"),
              React.createElement(Text, { style: styles.value }, data.client.gstin),
            )
          : null,
      ),

      // Part Details
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Part Specifications"),
        ...data.rfq.parts.map((part, i) =>
          React.createElement(
            View,
            { key: i, style: { marginBottom: 8 } },
            React.createElement(
              View,
              { style: styles.row },
              React.createElement(Text, { style: styles.label }, "Part Name"),
              React.createElement(Text, { style: styles.value }, part.partName),
            ),
            part.partNumber
              ? React.createElement(
                  View,
                  { style: styles.row },
                  React.createElement(Text, { style: styles.label }, "Part Number"),
                  React.createElement(Text, { style: styles.value }, part.partNumber),
                )
              : null,
            part.material
              ? React.createElement(
                  View,
                  { style: styles.row },
                  React.createElement(Text, { style: styles.label }, "Material/Model"),
                  React.createElement(Text, { style: styles.value }, part.material),
                )
              : null,
            part.surfaceFinish
              ? React.createElement(
                  View,
                  { style: styles.row },
                  React.createElement(Text, { style: styles.label }, "Surface Finish"),
                  React.createElement(Text, { style: styles.value }, part.surfaceFinish),
                )
              : null,
          ),
        ),
      ),

      // Commercial Terms Table
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Commercial Terms"),
        React.createElement(
          View,
          { style: styles.table },
          // Table header
          React.createElement(
            View,
            { style: styles.tableHeader },
            React.createElement(Text, { style: [styles.tableColHeader, styles.colPart] }, "Description"),
            React.createElement(Text, { style: [styles.tableColHeader, styles.colMaterial] }, "Material"),
            React.createElement(Text, { style: [styles.tableColHeader, styles.colQty] }, "Qty/Month"),
            React.createElement(Text, { style: [styles.tableColHeader, styles.colUnit] }, "Unit Price"),
            React.createElement(Text, { style: [styles.tableColHeader, styles.colTotal] }, "Total/Month"),
          ),
          // Table row
          React.createElement(
            View,
            { style: styles.tableRow },
            React.createElement(Text, { style: [styles.tableCol, styles.colPart] }, data.rfq.parts[0]?.partName ?? "—"),
            React.createElement(Text, { style: [styles.tableCol, styles.colMaterial] }, data.rfq.parts[0]?.material ?? "—"),
            React.createElement(Text, { style: [styles.tableCol, styles.colQty] }, data.costs.quantity.toLocaleString()),
            React.createElement(
              Text,
              { style: [styles.tableCol, styles.colUnit] },
              `${currencySymbol}${data.costs.unitPrice.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            ),
            React.createElement(
              Text,
              { style: [styles.tableCol, styles.colTotal] },
              `${currencySymbol}${data.costs.totalPerMonth.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            ),
          ),
          // Tooling cost row (if applicable)
          data.costs.toolingCost
            ? React.createElement(
                View,
                { style: styles.tableRow },
                React.createElement(Text, { style: [styles.tableCol, styles.colPart] }, "Tooling Cost (one-time)"),
                React.createElement(Text, { style: [styles.tableCol, styles.colMaterial] }, ""),
                React.createElement(Text, { style: [styles.tableCol, styles.colQty] }, "1"),
                React.createElement(
                  Text,
                  { style: [styles.tableCol, styles.colUnit] },
                  `${currencySymbol}${data.costs.toolingCost.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                ),
                React.createElement(
                  Text,
                  { style: [styles.tableCol, styles.colTotal] },
                  `${currencySymbol}${data.costs.toolingCost.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                ),
              )
            : null,
          // Total row
          React.createElement(
            View,
            { style: styles.totalRow },
            React.createElement(Text, { style: styles.totalLabel }, "Total Monthly Value"),
            React.createElement(
              Text,
              { style: styles.totalValue },
              `${currencySymbol}${data.costs.totalPerMonth.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            ),
          ),
        ),
      ),

      // Payment & Delivery Terms
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Terms"),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Payment Terms"),
          React.createElement(Text, { style: styles.value }, data.paymentTerms),
        ),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Delivery Lead Time"),
          React.createElement(Text, { style: styles.value }, data.deliveryLeadTime),
        ),
        React.createElement(
          View,
          { style: styles.row },
          React.createElement(Text, { style: styles.label }, "Validity"),
          React.createElement(Text, { style: styles.value }, `${data.validityDays} days from quotation date`),
        ),
      ),

      // Terms & Conditions
      React.createElement(
        View,
        { style: styles.section },
        React.createElement(Text, { style: styles.sectionTitle }, "Terms & Conditions"),
        React.createElement(Text, { style: styles.terms }, data.termsAndConditions),
      ),

      // Signature
      React.createElement(
        View,
        { style: { marginTop: 30 } },
        React.createElement(View, { style: styles.signatureLine }),
        React.createElement(Text, { style: styles.signatureLabel }, "Authorised Signatory"),
        React.createElement(
          Text,
          { style: { fontSize: 8, color: "#6b6b82", marginTop: 2 } },
          data.company.name,
        ),
      ),

      // Footer
      React.createElement(
        View,
        { style: styles.footer },
        React.createElement(
          Text,
          { style: styles.footerText },
          `${data.company.name} | ${data.company.contact}`,
        ),
        React.createElement(
          Text,
          { style: styles.footerText },
          `Generated on ${format(new Date(), "dd MMM yyyy HH:mm")}`,
        ),
      ),
    ),
  );
}

// ── Generator ────────────────────────────────────────────────────────────────

/**
 * Generate a quotation PDF as a Buffer.
 * This runs entirely in Node.js — no browser, no Puppeteer.
 */
export async function generateQuotationPDF(
  data: QuotationData,
): Promise<Buffer> {
  const element = React.createElement(QuotationDocument, { data }) as unknown as React.ReactElement<import("@react-pdf/renderer").DocumentProps>;
  const buffer = await renderToBuffer(element);
  return Buffer.from(buffer);
}

/**
 * Generate a sequential quotation number: QTN-YYYY-NNNN
 *
 * Uses the `settings` table as a counter, keyed by `quotation_sequence_YYYY`.
 * Atomically increments the counter via INSERT ... ON CONFLICT DO UPDATE
 * to avoid duplicates under concurrent requests.
 */
export async function generateQuotationNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const settingsKey = `quotation_sequence_${year}`;

  // Atomic upsert: insert starting at 1, or increment existing value by 1.
  // The RETURNING clause gives us the new value in a single round-trip.
  const rows = await db
    .insert(settings)
    .values({
      key: settingsKey,
      value: "1",
      valueType: "number",
      category: "sequences",
      label: `Quotation sequence counter for ${year}`,
      description: "Auto-incremented by the quotation generator. Do not edit manually.",
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: settings.key,
      set: {
        value: sql`(CAST(${settings.value} AS integer) + 1)::text`,
        updatedAt: new Date(),
      },
    })
    .returning({ value: settings.value });

  const nextSeq = parseInt(rows[0]?.value ?? "1", 10);
  const seq = nextSeq.toString().padStart(4, "0");
  return `QTN-${year}-${seq}`;
}

/**
 * Generate BOTH client and internal PDF copies.
 *
 * Client copy: unit price + total only (no cost breakdown)
 * Internal copy: full breakdown (material, machining, tooling, overhead, margin)
 *
 * Returns { clientPdf, internalPdf } as Buffers.
 */
export async function generateDualQuotationPDFs(
  data: QuotationData,
): Promise<{ readonly clientPdf: Buffer; readonly internalPdf: Buffer }> {
  // Client copy — strip internal breakdown, just show final prices
  const clientData: QuotationData = {
    ...data,
    internalBreakdown: undefined,
    termsAndConditions:
      data.termsAndConditions +
      "\n\nNote: Cost breakdown details are internal to Nicast and not included in this document.",
  };

  // Internal copy — include full breakdown in T&C section
  const breakdownLines: string[] = [];
  if (data.internalBreakdown) {
    const b = data.internalBreakdown;
    const curr = data.costs.currency === "INR" ? "Rs." : "$";
    breakdownLines.push("--- INTERNAL COST BREAKDOWN (NOT FOR CLIENT) ---");
    if (b.materialCost) breakdownLines.push(`Material: ${curr} ${b.materialCost.toLocaleString("en-IN")}`);
    if (b.machiningCost) breakdownLines.push(`Machining: ${curr} ${b.machiningCost.toLocaleString("en-IN")}`);
    if (b.labourCost) breakdownLines.push(`Labour: ${curr} ${b.labourCost.toLocaleString("en-IN")}`);
    if (b.toolingCost) breakdownLines.push(`Tooling: ${curr} ${b.toolingCost.toLocaleString("en-IN")}`);
    if (b.heatTreatmentCost) breakdownLines.push(`Heat Treatment: ${curr} ${b.heatTreatmentCost.toLocaleString("en-IN")}`);
    if (b.surfaceTreatmentCost) breakdownLines.push(`Surface Treatment: ${curr} ${b.surfaceTreatmentCost.toLocaleString("en-IN")}`);
    if (b.testingCost) breakdownLines.push(`Testing/QC: ${curr} ${b.testingCost.toLocaleString("en-IN")}`);
    if (b.overheadPercent) breakdownLines.push(`Overhead: ${b.overheadPercent}%`);
    if (b.marginPercent) breakdownLines.push(`Margin: ${b.marginPercent}%`);
    if (b.totalBeforeMargin) breakdownLines.push(`Total (before margin): ${curr} ${b.totalBeforeMargin.toLocaleString("en-IN")}`);
    breakdownLines.push(`Final Price: ${curr} ${data.costs.unitPrice.toLocaleString("en-IN")} per unit`);
  }

  const internalData: QuotationData = {
    ...data,
    termsAndConditions:
      data.termsAndConditions +
      (breakdownLines.length > 0 ? "\n\n" + breakdownLines.join("\n") : ""),
  };

  const [clientPdf, internalPdf] = await Promise.all([
    generateQuotationPDF(clientData),
    generateQuotationPDF(internalData),
  ]);

  return Object.freeze({ clientPdf, internalPdf });
}
