"use client";

import * as React from "react";
import {
  Package,
  Building2,
  Layers,
  Hash,
  Ruler,
  FileText,
  Paperclip,
  Download,
  AlertCircle,
  Cpu,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

/* ── Types ─────────────────────────────────────────────────────────────── */

export interface RfqOverviewData {
  readonly id: string;
  readonly partName: string;
  readonly client: string;
  readonly clientContact: string;
  readonly clientEmail: string;
  readonly status: string;
  readonly priority: "critical" | "high" | "medium" | "low";
  readonly material: string;
  readonly specification: string;
  readonly dimensions: string;
  readonly quantity: number;
  readonly surfaceFinish: string;
  readonly certifications: readonly string[];
  readonly deliveryTerms: string;
  readonly costEstimate: number | null;
  readonly currency: string;
  readonly attachments: readonly { readonly name: string; readonly size: string; readonly type: string }[];
  readonly aiFlags: readonly string[];
  readonly notes: string;
}

interface OverviewTabProps {
  readonly data: RfqOverviewData;
}

/* ── Component ─────────────────────────────────────────────────────────── */

export function OverviewTab({ data }: OverviewTabProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {/* Left Column: Part Details */}
      <div className="lg:col-span-2 flex flex-col gap-4">
        {/* Part Information */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-accent" />
              <CardTitle>Part Information</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <DetailField icon={Package} label="Part Name" value={data.partName} />
              <DetailField icon={Layers} label="Material" value={data.material} />
              <DetailField icon={FileText} label="Specification" value={data.specification} />
              <DetailField icon={Ruler} label="Dimensions" value={data.dimensions} />
              <DetailField icon={Hash} label="Quantity" value={String(data.quantity)} />
              <DetailField icon={Layers} label="Surface Finish" value={data.surfaceFinish} />
            </div>
            {data.certifications.length > 0 ? (
              <div className="mt-4">
                <p className="text-xs text-muted mb-2">Certifications Required</p>
                <div className="flex flex-wrap gap-1.5">
                  {data.certifications.map((cert) => (
                    <Badge key={cert} variant="purple" size="sm">
                      {cert}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Client Information */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-accent" />
              <CardTitle>Client Information</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <DetailField icon={Building2} label="Company" value={data.client} />
              <DetailField icon={FileText} label="Contact" value={data.clientContact} />
              <DetailField icon={FileText} label="Email" value={data.clientEmail} />
              <DetailField icon={FileText} label="Delivery Terms" value={data.deliveryTerms} />
            </div>
          </CardContent>
        </Card>

        {/* Attachments */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-accent" />
              <CardTitle>Attachments</CardTitle>
              <Badge variant="gray" size="sm">{data.attachments.length}</Badge>
            </div>
          </CardHeader>
          <CardContent>
            {data.attachments.length === 0 ? (
              <p className="text-xs text-muted">No attachments</p>
            ) : (
              <div className="flex flex-col gap-2">
                {data.attachments.map((file) => (
                  <div
                    key={file.name}
                    className="flex items-center gap-3 rounded-md border border-[var(--border)] bg-bg-secondary/50 px-3 py-2 transition-colors hover:border-[var(--border-hover)]"
                  >
                    <Paperclip className="h-4 w-4 text-muted shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-foreground truncate">{file.name}</p>
                      <p className="text-xs text-muted">{file.size} - {file.type}</p>
                    </div>
                    <Button variant="ghost" size="icon-sm">
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right Column: Status + AI + Cost */}
      <div className="flex flex-col gap-4">
        {/* Status Card */}
        <Card>
          <CardHeader>
            <CardTitle>Status</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Current Status</span>
                <Badge
                  variant={
                    data.status === "Completed"
                      ? "green"
                      : data.status === "Rejected"
                      ? "red"
                      : "yellow"
                  }
                  dot
                >
                  {data.status}
                </Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Priority</span>
                <Badge
                  variant={
                    data.priority === "critical"
                      ? "red"
                      : data.priority === "high"
                      ? "yellow"
                      : data.priority === "medium"
                      ? "blue"
                      : "gray"
                  }
                  dot
                >
                  {data.priority.charAt(0).toUpperCase() + data.priority.slice(1)}
                </Badge>
              </div>
              <Separator />
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted">Cost Estimate</span>
                <span className="text-sm font-mono font-medium text-foreground">
                  {data.costEstimate != null
                    ? `${data.currency}${data.costEstimate.toLocaleString()}`
                    : "Pending"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI Flags */}
        {data.aiFlags.length > 0 ? (
          <Card className="border-accent/20">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Cpu className="h-4 w-4 text-accent" />
                <CardTitle>AI Insights</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col gap-2">
                {data.aiFlags.map((flag) => (
                  <div
                    key={flag}
                    className="flex items-start gap-2 rounded-md bg-accent/5 p-2"
                  >
                    <AlertCircle className="h-3.5 w-3.5 text-accent shrink-0 mt-0.5" />
                    <p className="text-xs text-secondary leading-relaxed">{flag}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        ) : null}

        {/* Notes */}
        {data.notes ? (
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-secondary leading-relaxed">{data.notes}</p>
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

/* ── Detail Field ──────────────────────────────────────────────────────── */

interface DetailFieldProps {
  readonly icon: React.ElementType;
  readonly label: string;
  readonly value: string;
}

function DetailField({ icon: Icon, label, value }: DetailFieldProps) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="h-4 w-4 text-muted shrink-0 mt-0.5" />
      <div>
        <p className="text-xs text-muted">{label}</p>
        <p className="text-sm text-foreground font-medium">{value}</p>
      </div>
    </div>
  );
}
