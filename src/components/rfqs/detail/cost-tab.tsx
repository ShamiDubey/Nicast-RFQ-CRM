"use client";

import * as React from "react";
import {
  DollarSign,
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Edit3,
  Save,
  Plus,
  Trash2,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/ui/avatar";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface CostLineItem {
  readonly id: string;
  readonly description: string;
  readonly quantity: number;
  readonly unitPrice: number;
  readonly total: number;
}

export interface CostVersion {
  readonly version: number;
  readonly submittedBy: string;
  readonly submittedAt: string;
  readonly total: number;
  readonly status: "pending" | "approved" | "rejected" | "revision-requested";
  readonly reviewerComment?: string;
  readonly lineItems: readonly CostLineItem[];
}

export interface CostTabData {
  readonly currentVersion: CostVersion | null;
  readonly history: readonly CostVersion[];
  readonly role: "qnpd" | "admin" | "viewer";
}

interface CostTabProps {
  readonly data: CostTabData;
  readonly rfqId?: string;
  readonly onCostSubmitted?: () => void;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function CostTab({ data, rfqId, onCostSubmitted }: CostTabProps) {
  const [isEditing, setIsEditing] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [editableItems, setEditableItems] = React.useState<readonly CostLineItem[]>(
    data.currentVersion?.lineItems ?? []
  );

  const handleAddLine = React.useCallback(() => {
    const newItem: CostLineItem = {
      id: `line-${Date.now()}`,
      description: "",
      quantity: 1,
      unitPrice: 0,
      total: 0,
    };
    setEditableItems((prev) => [...prev, newItem]);
  }, []);

  const handleRemoveLine = React.useCallback((id: string) => {
    setEditableItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleUpdateLine = React.useCallback(
    (id: string, field: keyof CostLineItem, value: string | number) => {
      setEditableItems((prev) =>
        prev.map((item) => {
          if (item.id !== id) return item;
          const updated = { ...item, [field]: value };
          return {
            ...updated,
            total: updated.quantity * updated.unitPrice,
          };
        })
      );
    },
    []
  );

  const totalAmount = editableItems.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);

  const handleSubmitCostSheet = React.useCallback(async () => {
    if (!rfqId || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);

    // Build cost breakdown from line items
    const materialItem = editableItems.find((i) => i.description.toLowerCase().includes("material"));
    const machiningItem = editableItems.find((i) => i.description.toLowerCase().includes("machining"));
    const labourItem = editableItems.find((i) => i.description.toLowerCase().includes("labour") || i.description.toLowerCase().includes("labor"));
    const overheadItem = editableItems.find((i) => i.description.toLowerCase().includes("overhead"));
    const heatItem = editableItems.find((i) => i.description.toLowerCase().includes("heat"));
    const surfaceItem = editableItems.find((i) => i.description.toLowerCase().includes("surface"));
    const testingItem = editableItems.find((i) => i.description.toLowerCase().includes("testing") || i.description.toLowerCase().includes("certification"));
    const packagingItem = editableItems.find((i) => i.description.toLowerCase().includes("packaging"));
    const transportItem = editableItems.find((i) => i.description.toLowerCase().includes("transport"));

    const costPayload = {
      materialCost: String(materialItem ? materialItem.quantity * materialItem.unitPrice : 0),
      machiningCost: String(machiningItem ? machiningItem.quantity * machiningItem.unitPrice : 0),
      labourCost: String(labourItem ? labourItem.quantity * labourItem.unitPrice : 0),
      overheadCost: String(overheadItem ? overheadItem.quantity * overheadItem.unitPrice : 0),
      heatTreatmentCost: String(heatItem ? heatItem.quantity * heatItem.unitPrice : 0),
      surfaceTreatmentCost: String(surfaceItem ? surfaceItem.quantity * surfaceItem.unitPrice : 0),
      testingCost: String(testingItem ? testingItem.quantity * testingItem.unitPrice : 0),
      packagingCost: String(packagingItem ? packagingItem.quantity * packagingItem.unitPrice : 0),
      transportCost: String(transportItem ? transportItem.quantity * transportItem.unitPrice : 0),
      subtotal: String(totalAmount),
      marginPercent: "0",
      marginAmount: "0",
      totalCost: String(totalAmount),
      lineItems: editableItems.map((item) => ({
        id: item.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        total: item.quantity * item.unitPrice,
      })),
      isAiGenerated: false,
    };

    try {
      const res = await fetch(`/api/rfqs/${rfqId}/costs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(costPayload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `Failed to submit (${res.status})`);
      }

      setIsEditing(false);
      onCostSubmitted?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Submit failed";
      setSubmitError(message);
    } finally {
      setIsSubmitting(false);
    }
  }, [rfqId, editableItems, totalAmount, isSubmitting, onCostSubmitted]);

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Main: Cost Form */}
      <div className="lg:col-span-2 flex flex-col gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <DollarSign className="h-4 w-4 text-accent" />
                <CardTitle>Cost Quotation</CardTitle>
                {data.currentVersion ? (
                  <Badge variant="gray" size="sm">
                    v{data.currentVersion.version}
                  </Badge>
                ) : null}
              </div>
              {data.role === "qnpd" ? (
                <Button
                  variant={isEditing ? "primary" : "secondary"}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setIsEditing((prev) => !prev)}
                >
                  {isEditing ? (
                    <>
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </>
                  ) : (
                    <>
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </>
                  )}
                </Button>
              ) : null}
            </div>
            <CardDescription>
              {data.role === "qnpd"
                ? "Prepare and submit cost quotation for this RFQ"
                : data.role === "admin"
                ? "Review and approve/reject the submitted quotation"
                : "View the current cost quotation"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.currentVersion == null && !isEditing ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <DollarSign className="h-8 w-8 text-muted mb-3" />
                <p className="text-sm font-medium text-foreground">No quotation yet</p>
                <p className="mt-1 text-xs text-muted">
                  {data.role === "qnpd"
                    ? "Click Edit to start preparing the cost quotation"
                    : "Waiting for QNPD to submit a cost quotation"}
                </p>
                {data.role === "qnpd" ? (
                  <Button
                    variant="primary"
                    size="sm"
                    className="mt-4 gap-1.5"
                    onClick={() => setIsEditing(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Start Quotation
                  </Button>
                ) : null}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {/* Line Items Table */}
                <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
                        <th className="px-3 py-2 text-left text-xs font-medium text-muted uppercase tracking-wider">
                          Description
                        </th>
                        <th className="w-24 px-3 py-2 text-right text-xs font-medium text-muted uppercase tracking-wider">
                          Qty
                        </th>
                        <th className="w-32 px-3 py-2 text-right text-xs font-medium text-muted uppercase tracking-wider">
                          Unit Price
                        </th>
                        <th className="w-32 px-3 py-2 text-right text-xs font-medium text-muted uppercase tracking-wider">
                          Total
                        </th>
                        {isEditing ? <th className="w-10 px-3 py-2" /> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {editableItems.map((item) => (
                        <tr
                          key={item.id}
                          className="border-b border-[var(--border)] last:border-0"
                        >
                          <td className="px-3 py-2">
                            {isEditing ? (
                              <input
                                type="text"
                                value={item.description}
                                onChange={(e) =>
                                  handleUpdateLine(item.id, "description", e.target.value)
                                }
                                className="w-full bg-transparent text-sm text-foreground border-b border-[var(--border)] pb-0.5 focus:border-accent focus:outline-none"
                                placeholder="Line item description"
                              />
                            ) : (
                              <span className="text-sm text-foreground">{item.description}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {isEditing ? (
                              <input
                                type="number"
                                value={item.quantity}
                                onChange={(e) =>
                                  handleUpdateLine(item.id, "quantity", Number(e.target.value))
                                }
                                className="w-20 bg-transparent text-right text-sm font-mono text-foreground border-b border-[var(--border)] pb-0.5 focus:border-accent focus:outline-none"
                              />
                            ) : (
                              <span className="text-sm font-mono text-foreground">{item.quantity}</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {isEditing ? (
                              <input
                                type="number"
                                value={item.unitPrice}
                                onChange={(e) =>
                                  handleUpdateLine(item.id, "unitPrice", Number(e.target.value))
                                }
                                className="w-28 bg-transparent text-right text-sm font-mono text-foreground border-b border-[var(--border)] pb-0.5 focus:border-accent focus:outline-none"
                                step="0.01"
                              />
                            ) : (
                              <span className="text-sm font-mono text-foreground">
                                ${item.unitPrice.toLocaleString()}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="text-sm font-mono text-foreground">
                              ${(item.quantity * item.unitPrice).toLocaleString()}
                            </span>
                          </td>
                          {isEditing ? (
                            <td className="px-3 py-2">
                              <button
                                type="button"
                                onClick={() => handleRemoveLine(item.id)}
                                className="text-muted hover:text-error transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {isEditing ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleAddLine}
                    className="self-start gap-1.5 text-muted"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Line Item
                  </Button>
                ) : null}

                {/* Total */}
                <div className="flex items-center justify-between rounded-lg bg-bg-surface/50 px-4 py-3">
                  <span className="text-sm font-medium text-foreground">Total</span>
                  <span className="text-lg font-mono font-bold text-foreground">
                    ${totalAmount.toLocaleString()}
                  </span>
                </div>

                {/* Submit Error */}
                {submitError ? (
                  <div className="rounded-md border border-error/30 bg-error/5 px-3 py-2">
                    <p className="text-xs text-error">{submitError}</p>
                  </div>
                ) : null}

                {/* Submit / Review Actions */}
                {isEditing && data.role === "qnpd" ? (
                  <div className="flex items-center gap-2 justify-end">
                    <Button variant="secondary" size="sm" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      className="gap-1.5"
                      onClick={handleSubmitCostSheet}
                      disabled={isSubmitting || editableItems.length === 0}
                    >
                      <Save className="h-3.5 w-3.5" />
                      {isSubmitting ? "Submitting..." : "Submit for Review"}
                    </Button>
                  </div>
                ) : null}

                {data.role === "admin" && data.currentVersion?.status === "pending" ? (
                  <div className="flex items-center gap-2 justify-end mt-2">
                    <Button variant="destructive" size="sm" className="gap-1.5">
                      <XCircle className="h-3.5 w-3.5" />
                      Request Changes
                    </Button>
                    <Button variant="primary" size="sm" className="gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve Quotation
                    </Button>
                  </div>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: Version History */}
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-accent" />
              <CardTitle>Version History</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            {data.history.length === 0 ? (
              <p className="text-xs text-muted text-center py-4">No versions yet</p>
            ) : (
              <div className="flex flex-col gap-3">
                {data.history.map((ver) => (
                  <div
                    key={ver.version}
                    className="rounded-md border border-[var(--border)] bg-bg-secondary/50 p-3 transition-colors hover:border-[var(--border-hover)]"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <Badge variant="gray" size="sm">v{ver.version}</Badge>
                      <VersionStatusBadge status={ver.status} />
                    </div>
                    <p className="text-sm font-mono font-medium text-foreground">
                      ${ver.total.toLocaleString()}
                    </p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <UserAvatar name={ver.submittedBy} size="xs" />
                      <span className="text-xs text-muted">{ver.submittedBy}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {new Date(ver.submittedAt).toLocaleDateString("en-IL", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                    {ver.reviewerComment ? (
                      <div className="mt-2 rounded bg-bg-surface/50 px-2 py-1.5">
                        <p className="text-xs text-secondary italic">"{ver.reviewerComment}"</p>
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/* ── Status Badge ──────────────────────────────────────────────────────── */

function VersionStatusBadge({ status }: { readonly status: CostVersion["status"] }) {
  const config = {
    pending: { variant: "yellow" as const, icon: Clock, label: "Pending" },
    approved: { variant: "green" as const, icon: CheckCircle2, label: "Approved" },
    rejected: { variant: "red" as const, icon: XCircle, label: "Rejected" },
    "revision-requested": { variant: "yellow" as const, icon: Edit3, label: "Revision" },
  };

  const c = config[status];
  const Icon = c.icon;

  return (
    <Badge variant={c.variant} size="sm" className="gap-1">
      <Icon className="h-3 w-3" />
      {c.label}
    </Badge>
  );
}
