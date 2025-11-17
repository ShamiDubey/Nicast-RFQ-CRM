"use client";

import * as React from "react";
import {
  Settings,
  Clock,
  Bell,
  Layers,
  Calendar,
  FileImage,
  Key,
  Save,
  Plus,
  Trash2,
  Edit3,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  UserPlus,
  XCircle,
  Shield,
} from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { apiGet, apiPatch, apiPost, ApiError } from "@/lib/api-client";

/* ── Types ─────────────────────────────────────────────────────────────── */

interface MaterialRate {
  readonly id: string;
  readonly materialName: string;
  readonly materialGrade: string | null;
  readonly category: string | null;
  readonly ratePerUnit: string;
  readonly unit: string;
  readonly currency: string;
  readonly supplierName: string | null;
  readonly supplierContact: string | null;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly notes: string | null;
  readonly isActive: boolean;
  readonly updatedBy: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

interface Holiday {
  readonly id: string;
  readonly name: string;
  readonly date: string;
  readonly year: number;
  readonly isNational: boolean;
  readonly state: string | null;
  readonly description: string | null;
  readonly isRecurring: boolean;
  readonly isActive: boolean;
  readonly createdAt: string;
}

interface SettingsPayload {
  readonly settings: Record<string, unknown>;
  readonly materialRates: readonly MaterialRate[];
  readonly holidays: readonly Holiday[];
}

/* ── Static config for API integrations (env-based, not from DB) ────── */

const API_INTEGRATIONS = [
  { name: "OpenAI (GPT-4)", envKey: "OPENAI_API_KEY" },
  { name: "Anthropic (Claude)", envKey: "ANTHROPIC_API_KEY" },
  { name: "Resend (Email)", envKey: "RESEND_API_KEY" },
  { name: "Telegram Bot", envKey: "TELEGRAM_BOT_TOKEN" },
  { name: "AWS S3 (Storage)", envKey: "AWS_ACCESS_KEY_ID" },
  { name: "IMAP (Incoming Email)", envKey: "IMAP_HOST" },
  { name: "WhatsApp Business", envKey: "WHATSAPP_TOKEN" },
] as const;

/* ── Settings Tabs ─────────────────────────────────────────────────────── */

const SETTINGS_TABS = [
  { value: "access-requests", label: "Access Requests", icon: UserPlus },
  { value: "sla", label: "SLA Windows", icon: Clock },
  { value: "materials", label: "Material Rates", icon: Layers },
  { value: "holidays", label: "Holiday Calendar", icon: Calendar },
  { value: "notifications", label: "Notifications", icon: Bell },
  { value: "branding", label: "Branding", icon: FileImage },
  { value: "integrations", label: "API Keys", icon: Key },
] as const;

/* ── Page Component ────────────────────────────────────────────────────── */

export default function SettingsPage() {
  const [data, setData] = React.useState<SettingsPayload | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  const fetchSettings = React.useCallback(async () => {
    try {
      setFetchError(null);
      const res = await apiGet<SettingsPayload>("/api/settings");
      if (res.success && res.data) {
        setData(res.data);
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to load settings";
      setFetchError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-64" />
        <Skeleton className="h-10 w-full max-w-lg" />
        <Skeleton className="h-[500px] w-full rounded-lg" />
      </div>
    );
  }

  if (fetchError || !data) {
    return (
      <div className="flex flex-col gap-6">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-error" />
              <p className="text-sm text-error">{fetchError ?? "Failed to load settings"}</p>
            </div>
            <Button variant="secondary" size="sm" className="mt-4" onClick={fetchSettings}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
          <Settings className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Settings
          </h1>
          <p className="text-sm text-secondary">
            Configure system behavior, SLA windows, and integrations
          </p>
        </div>
      </div>

      {/* Tabs */}
      <Tabs.Root defaultValue="access-requests" className="flex flex-col lg:flex-row gap-6">
        {/* Tab List (Sidebar on Desktop) */}
        <Tabs.List className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible lg:w-[200px] shrink-0 border-b lg:border-b-0 lg:border-r border-[var(--border)] pb-2 lg:pb-0 lg:pr-4">
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <Tabs.Trigger
                key={tab.value}
                value={tab.value}
                className={cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap",
                  "transition-all duration-200",
                  "text-secondary hover:bg-bg-surface hover:text-foreground",
                  "data-[state=active]:bg-accent-muted data-[state=active]:text-accent",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {tab.label}
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        {/* Tab Content */}
        <div className="flex-1 min-w-0">
          <Tabs.Content value="access-requests">
            <AccessRequestsPanel />
          </Tabs.Content>

          <Tabs.Content value="sla">
            <SlaSettings settingsMap={data.settings} onSaved={fetchSettings} />
          </Tabs.Content>
          <Tabs.Content value="materials">
            <MaterialRatesSettings rates={data.materialRates} />
          </Tabs.Content>
          <Tabs.Content value="holidays">
            <HolidayCalendarSettings holidays={data.holidays} />
          </Tabs.Content>
          <Tabs.Content value="notifications">
            <NotificationSettings settingsMap={data.settings} onSaved={fetchSettings} />
          </Tabs.Content>
          <Tabs.Content value="branding">
            <BrandingSettings settingsMap={data.settings} onSaved={fetchSettings} />
          </Tabs.Content>
          <Tabs.Content value="integrations">
            <IntegrationSettings settingsMap={data.settings} />
          </Tabs.Content>
        </div>
      </Tabs.Root>
    </div>
  );
}

/* ── Save Feedback Banner ─────────────────────────────────────────────── */

function SaveFeedback({
  status,
  errorMsg,
}: {
  readonly status: "idle" | "saved" | "error";
  readonly errorMsg: string | null;
}) {
  if (status === "saved") {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-md bg-success/5 border border-success/20 px-3 py-2">
        <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
        <p className="text-xs text-success">Settings saved successfully.</p>
      </div>
    );
  }
  if (status === "error" && errorMsg) {
    return (
      <div className="mt-4 flex items-center gap-2 rounded-md bg-error/5 border border-error/20 px-3 py-2">
        <AlertCircle className="h-4 w-4 text-error shrink-0" />
        <p className="text-xs text-error">{errorMsg}</p>
      </div>
    );
  }
  return null;
}

/* ── SLA Settings ──────────────────────────────────────────────────────── */

interface SlaWindow {
  stage: string;
  hours: number;
  reminderHours: number;
}

const DEFAULT_SLA_WINDOWS: readonly SlaWindow[] = [
  { stage: "Marketing Review", hours: 24, reminderHours: 6 },
  { stage: "QNPD Quotation", hours: 48, reminderHours: 12 },
  { stage: "Admin Review", hours: 12, reminderHours: 4 },
  { stage: "Client Response", hours: 72, reminderHours: 24 },
];

function SlaSettings({
  settingsMap,
  onSaved,
}: {
  readonly settingsMap: Record<string, unknown>;
  readonly onSaved: () => void;
}) {
  const initialSla = React.useMemo(() => {
    const raw = settingsMap["sla_windows"];
    if (Array.isArray(raw)) return raw as SlaWindow[];
    if (typeof raw === "string") {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed as SlaWindow[];
      } catch { /* fallback */ }
    }
    return [...DEFAULT_SLA_WINDOWS];
  }, [settingsMap]);

  const initialAutoReply = React.useMemo(() => {
    const raw = settingsMap["auto_reply_enabled"];
    if (typeof raw === "boolean") return raw;
    if (typeof raw === "string") return raw === "true";
    return true;
  }, [settingsMap]);

  const [slaWindows, setSlaWindows] = React.useState<SlaWindow[]>([...initialSla]);
  const [autoReply, setAutoReply] = React.useState(initialAutoReply);
  const [saving, setSaving] = React.useState(false);
  const [saveResult, setSaveResult] = React.useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  function updateSla(index: number, field: "hours" | "reminderHours", value: number) {
    setSlaWindows((prev) =>
      prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
    );
    setSaveResult("idle");
  }

  async function handleSave() {
    setSaving(true);
    setSaveResult("idle");
    setErrorMsg(null);

    try {
      const res = await apiPatch("/api/settings", {
        settings: {
          sla_windows: slaWindows,
          auto_reply_enabled: autoReply,
        },
      });
      if (res.success) {
        setSaveResult("saved");
        onSaved();
      } else {
        setSaveResult("error");
        setErrorMsg(res.error ?? "Failed to save SLA settings");
      }
    } catch (err) {
      setSaveResult("error");
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save SLA settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>SLA Windows & Reminders</CardTitle>
        <CardDescription>
          Configure the maximum allowed time for each pipeline stage and when reminders trigger
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                <th className="pb-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Stage</th>
                <th className="pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">SLA Window (hours)</th>
                <th className="pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Reminder Before (hours)</th>
                <th className="pb-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {slaWindows.map((sla, idx) => (
                <tr key={sla.stage} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-3 text-sm text-foreground font-medium">{sla.stage}</td>
                  <td className="py-3 text-right">
                    <input
                      type="number"
                      value={sla.hours}
                      onChange={(e) => updateSla(idx, "hours", Number(e.target.value))}
                      className="w-20 bg-transparent text-right text-sm font-mono text-foreground border-b border-[var(--border)] pb-0.5 focus:border-accent focus:outline-none"
                    />
                  </td>
                  <td className="py-3 text-right">
                    <input
                      type="number"
                      value={sla.reminderHours}
                      onChange={(e) => updateSla(idx, "reminderHours", Number(e.target.value))}
                      className="w-20 bg-transparent text-right text-sm font-mono text-foreground border-b border-[var(--border)] pb-0.5 focus:border-accent focus:outline-none"
                    />
                  </td>
                  <td className="py-3 text-right">
                    <Button variant="ghost" size="icon-sm">
                      <Edit3 className="h-3.5 w-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <Separator className="my-4" />

        {/* Auto-reply Mode */}
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">Auto-Reply Mode</p>
            <p className="text-xs text-muted mt-0.5">
              Automatically send acknowledgment emails when new RFQs are received
            </p>
          </div>
          <ToggleSwitch
            checked={autoReply}
            onChange={(v) => {
              setAutoReply(v);
              setSaveResult("idle");
            }}
          />
        </div>

        <SaveFeedback status={saveResult} errorMsg={errorMsg} />
      </CardContent>
      <CardFooter>
        <Button
          variant="primary"
          size="sm"
          className="ml-auto gap-1.5"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ── Material Rates Settings ───────────────────────────────────────────── */

function MaterialRatesSettings({
  rates,
}: {
  readonly rates: readonly MaterialRate[];
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Material Rates</CardTitle>
            <CardDescription>Manage base material pricing used for AI cost estimates</CardDescription>
          </div>
          <Button variant="primary" size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Add Material
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {rates.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Layers className="h-8 w-8 text-muted mb-3" />
            <p className="text-sm text-muted">No material rates configured yet.</p>
            <p className="text-xs text-muted mt-1">Click "Add Material" to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[var(--border)] bg-bg-secondary/50">
                  <th className="px-3 py-2.5 text-left text-xs font-medium text-muted uppercase tracking-wider">Material</th>
                  <th className="px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Unit Price</th>
                  <th className="px-3 py-2.5 text-center text-xs font-medium text-muted uppercase tracking-wider">Unit</th>
                  <th className="px-3 py-2.5 text-right text-xs font-medium text-muted uppercase tracking-wider">Last Updated</th>
                  <th className="px-3 py-2.5 w-20" />
                </tr>
              </thead>
              <tbody>
                {rates.map((rate) => (
                  <tr key={rate.id} className="border-b border-[var(--border)] last:border-0 hover:bg-bg-surface/30 transition-colors">
                    <td className="px-3 py-2.5 text-sm text-foreground font-medium">
                      {rate.materialName}
                      {rate.materialGrade ? (
                        <span className="ml-1.5 text-xs text-muted">({rate.materialGrade})</span>
                      ) : null}
                    </td>
                    <td className="px-3 py-2.5 text-right text-sm font-mono text-foreground">
                      {rate.currency === "INR" ? "\u20B9" : "$"}{Number(rate.ratePerUnit).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <Badge variant="gray" size="sm">{rate.unit}</Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right text-xs text-muted">
                      {new Date(rate.updatedAt).toLocaleDateString()}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex items-center gap-1 justify-end">
                        <Button variant="ghost" size="icon-sm">
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon-sm" className="text-error/60 hover:text-error">
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Holiday Calendar Settings ─────────────────────────────────────────── */

function HolidayCalendarSettings({
  holidays,
}: {
  readonly holidays: readonly Holiday[];
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Holiday Calendar</CardTitle>
            <CardDescription>
              Holidays pause SLA timers. Configure observed holidays for accurate SLA tracking.
            </CardDescription>
          </div>
          <Button variant="primary" size="sm" className="gap-1.5">
            <Plus className="h-3.5 w-3.5" />
            Add Holiday
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {holidays.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <Calendar className="h-8 w-8 text-muted mb-3" />
            <p className="text-sm text-muted">No holidays configured yet.</p>
            <p className="text-xs text-muted mt-1">Click "Add Holiday" to get started.</p>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {holidays.map((holiday) => (
              <div
                key={holiday.id}
                className="flex items-center justify-between rounded-md border border-[var(--border)] bg-bg-secondary/50 px-3 py-2.5 transition-colors hover:border-[var(--border-hover)]"
              >
                <div>
                  <p className="text-sm text-foreground font-medium">{holiday.name}</p>
                  <p className="text-xs text-muted">{holiday.date}</p>
                </div>
                <Button variant="ghost" size="icon-sm" className="text-muted hover:text-error">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* ── Notification Settings ─────────────────────────────────────────────── */

function NotificationSettings({
  settingsMap,
  onSaved,
}: {
  readonly settingsMap: Record<string, unknown>;
  readonly onSaved: () => void;
}) {
  function parseBool(key: string, fallback: boolean): boolean {
    const raw = settingsMap[key];
    if (typeof raw === "boolean") return raw;
    if (typeof raw === "string") return raw === "true";
    return fallback;
  }

  const [toggles, setToggles] = React.useState({
    sla_warning_notifications: parseBool("sla_warning_notifications", true),
    sla_breach_escalation: parseBool("sla_breach_escalation", true),
    new_rfq_notifications: parseBool("new_rfq_notifications", true),
    cost_approval_notifications: parseBool("cost_approval_notifications", true),
    telegram_notifications: parseBool("telegram_notifications", true),
    daily_digest_email: parseBool("daily_digest_email", false),
  });
  const [saving, setSaving] = React.useState(false);
  const [saveResult, setSaveResult] = React.useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  function updateToggle(key: keyof typeof toggles, value: boolean) {
    setToggles((prev) => ({ ...prev, [key]: value }));
    setSaveResult("idle");
  }

  async function handleSave() {
    setSaving(true);
    setSaveResult("idle");
    setErrorMsg(null);

    try {
      const res = await apiPatch("/api/settings", { settings: toggles });
      if (res.success) {
        setSaveResult("saved");
        onSaved();
      } else {
        setSaveResult("error");
        setErrorMsg(res.error ?? "Failed to save notification settings");
      }
    } catch (err) {
      setSaveResult("error");
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save notification settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Notification Preferences</CardTitle>
        <CardDescription>Configure how and when notifications are sent to team members</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4">
          <SettingRow
            title="SLA Warning Notifications"
            description="Alert team members when an RFQ approaches its SLA deadline"
            checked={toggles.sla_warning_notifications}
            onChange={(v) => updateToggle("sla_warning_notifications", v)}
          />
          <Separator />
          <SettingRow
            title="SLA Breach Escalation"
            description="Escalate to team lead and admin when SLA is breached"
            checked={toggles.sla_breach_escalation}
            onChange={(v) => updateToggle("sla_breach_escalation", v)}
          />
          <Separator />
          <SettingRow
            title="New RFQ Notifications"
            description="Notify assigned team member when a new RFQ arrives"
            checked={toggles.new_rfq_notifications}
            onChange={(v) => updateToggle("new_rfq_notifications", v)}
          />
          <Separator />
          <SettingRow
            title="Cost Approval Notifications"
            description="Notify admin when a quotation is submitted for review"
            checked={toggles.cost_approval_notifications}
            onChange={(v) => updateToggle("cost_approval_notifications", v)}
          />
          <Separator />
          <SettingRow
            title="Telegram Notifications"
            description="Send critical alerts via Telegram bot in addition to email"
            checked={toggles.telegram_notifications}
            onChange={(v) => updateToggle("telegram_notifications", v)}
          />
          <Separator />
          <SettingRow
            title="Daily Digest Email"
            description="Send a summary of pipeline activity to admins every morning at 08:00"
            checked={toggles.daily_digest_email}
            onChange={(v) => updateToggle("daily_digest_email", v)}
          />
        </div>
        <SaveFeedback status={saveResult} errorMsg={errorMsg} />
      </CardContent>
      <CardFooter>
        <Button
          variant="primary"
          size="sm"
          className="ml-auto gap-1.5"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ── Branding Settings ─────────────────────────────────────────────────── */

function BrandingSettings({
  settingsMap,
  onSaved,
}: {
  readonly settingsMap: Record<string, unknown>;
  readonly onSaved: () => void;
}) {
  function str(key: string, fallback: string): string {
    const raw = settingsMap[key];
    if (typeof raw === "string") return raw;
    return fallback;
  }

  const [companyName, setCompanyName] = React.useState(str("company_name", ""));
  const [registrationNumber, setRegistrationNumber] = React.useState(str("registration_number", ""));
  const [phone, setPhone] = React.useState(str("company_phone", ""));
  const [email, setEmail] = React.useState(str("company_email", ""));
  const [address, setAddress] = React.useState(str("company_address", ""));
  const [saving, setSaving] = React.useState(false);
  const [saveResult, setSaveResult] = React.useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setSaveResult("idle");
    setErrorMsg(null);

    try {
      const res = await apiPatch("/api/settings", {
        settings: {
          company_name: companyName,
          registration_number: registrationNumber,
          company_phone: phone,
          company_email: email,
          company_address: address,
        },
      });
      if (res.success) {
        setSaveResult("saved");
        onSaved();
      } else {
        setSaveResult("error");
        setErrorMsg(res.error ?? "Failed to save branding settings");
      }
    } catch (err) {
      setSaveResult("error");
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save branding settings");
    } finally {
      setSaving(false);
    }
  }

  function handleChange(setter: React.Dispatch<React.SetStateAction<string>>) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value);
      setSaveResult("idle");
    };
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company Branding</CardTitle>
        <CardDescription>
          Configure letterhead and branding used in generated quotations and communications
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-6">
          {/* Letterhead Upload */}
          <div>
            <p className="text-sm font-medium text-foreground mb-2">Company Letterhead</p>
            <div className="flex items-center gap-4">
              <div className="flex h-24 w-48 items-center justify-center rounded-lg border-2 border-dashed border-[var(--border)] bg-bg-secondary/50">
                <div className="text-center">
                  <FileImage className="h-6 w-6 mx-auto text-muted mb-1" />
                  <p className="text-xs text-muted">Upload letterhead</p>
                </div>
              </div>
              <div>
                <Button variant="secondary" size="sm" className="gap-1.5">
                  <Plus className="h-3.5 w-3.5" />
                  Upload
                </Button>
                <p className="mt-1 text-xs text-muted">PNG, JPG, or PDF. Max 5MB.</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Company Details */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs text-muted mb-1 block">Company Name</label>
              <Input value={companyName} onChange={handleChange(setCompanyName)} />
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">Registration Number</label>
              <Input value={registrationNumber} onChange={handleChange(setRegistrationNumber)} />
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">Phone</label>
              <Input value={phone} onChange={handleChange(setPhone)} />
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">Email</label>
              <Input value={email} onChange={handleChange(setEmail)} />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-muted mb-1 block">Address</label>
              <Input value={address} onChange={handleChange(setAddress)} />
            </div>
          </div>
        </div>
        <SaveFeedback status={saveResult} errorMsg={errorMsg} />
      </CardContent>
      <CardFooter>
        <Button
          variant="primary"
          size="sm"
          className="ml-auto gap-1.5"
          onClick={handleSave}
          disabled={saving}
        >
          {saving ? (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
          ) : (
            <Save className="h-3.5 w-3.5" />
          )}
          {saving ? "Saving..." : "Save Changes"}
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ── Integration / API Settings ────────────────────────────────────────── */

function IntegrationSettings({
  settingsMap,
}: {
  readonly settingsMap: Record<string, unknown>;
}) {
  // Derive configured status from the settings map if available,
  // otherwise fall back to showing all as "not-configured".
  const integrations = API_INTEGRATIONS.map((api) => {
    const raw = settingsMap[`api_status_${api.envKey.toLowerCase()}`];
    const configured =
      typeof raw === "string" ? raw === "configured" : typeof raw === "boolean" ? raw : false;
    const lastUsed = settingsMap[`api_last_used_${api.envKey.toLowerCase()}`];
    return {
      ...api,
      status: configured ? ("configured" as const) : ("not-configured" as const),
      lastUsed: typeof lastUsed === "string" ? lastUsed : null,
    };
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-warning" />
          <CardTitle>API Integrations</CardTitle>
        </div>
        <CardDescription>
          Status of configured API keys. For security, keys are never displayed.
          Configure via environment variables.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-2">
          {integrations.map((api) => (
            <div
              key={api.name}
              className="flex items-center justify-between rounded-md border border-[var(--border)] bg-bg-secondary/50 px-4 py-3 transition-colors hover:border-[var(--border-hover)]"
            >
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-md",
                    api.status === "configured" ? "bg-success/10" : "bg-error/10"
                  )}
                >
                  <Key
                    className={cn(
                      "h-4 w-4",
                      api.status === "configured" ? "text-success" : "text-error"
                    )}
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{api.name}</p>
                  {api.lastUsed ? (
                    <p className="text-xs text-muted">Last used {api.lastUsed}</p>
                  ) : null}
                </div>
              </div>
              <Badge
                variant={api.status === "configured" ? "green" : "red"}
                dot
                size="sm"
              >
                {api.status === "configured" ? "Configured" : "Not Configured"}
              </Badge>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Helper Components ─────────────────────────────────────────────────── */

function SettingRow({
  title,
  description,
  checked,
  onChange,
}: {
  readonly title: string;
  readonly description: string;
  readonly checked: boolean;
  readonly onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-foreground">{title}</p>
        <p className="text-xs text-muted mt-0.5">{description}</p>
      </div>
      <ToggleSwitch checked={checked} onChange={onChange} />
    </div>
  );
}

function ToggleSwitch({
  checked,
  onChange,
}: {
  readonly checked: boolean;
  readonly onChange: (value: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full",
        "transition-colors duration-200",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        checked ? "bg-accent" : "bg-faint"
      )}
    >
      <span
        className={cn(
          "inline-block h-4 w-4 rounded-full bg-white shadow-sm",
          "transition-transform duration-200",
          checked ? "translate-x-6" : "translate-x-1"
        )}
      />
    </button>
  );
}

/* ── Access Requests Panel ─────────────────────────────────────────── */

interface AccessRequest {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly department: string | null;
  readonly reason: string | null;
  readonly status: string;
  readonly assignedRole: string | null;
  readonly reviewNote: string | null;
  readonly createdAt: string;
}

const ROLES = [
  { value: "admin", label: "Admin" },
  { value: "marketing_lead", label: "Marketing Lead" },
  { value: "marketing_member", label: "Marketing Member" },
  { value: "qnpd_engineer", label: "QNPD Engineer" },
  { value: "viewer", label: "Viewer" },
] as const;

function AccessRequestsPanel() {
  const [requests, setRequests] = React.useState<AccessRequest[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [actionLoading, setActionLoading] = React.useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = React.useState<Record<string, string>>({});
  const [rejectReason, setRejectReason] = React.useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const fetchRequests = React.useCallback(async () => {
    try {
      setError(null);
      const res = await apiGet<AccessRequest[]>("/api/admin/access-requests");
      setRequests(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load requests");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { void fetchRequests(); }, [fetchRequests]);

  const handleApprove = async (req: AccessRequest) => {
    const role = selectedRoles[req.id];
    if (!role) {
      setError("Please select a role before approving");
      return;
    }
    setActionLoading(req.id);
    setError(null);
    try {
      const res = await apiPost<{ message: string }>(`/api/admin/access-requests/${req.id}/approve`, { role });
      setSuccessMsg(res.data?.message ?? `Approved ${req.name}`);
      setTimeout(() => setSuccessMsg(null), 5000);
      void fetchRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Approval failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (req: AccessRequest) => {
    const reason = rejectReason[req.id];
    if (!reason?.trim()) {
      setError("Please enter a rejection reason");
      return;
    }
    setActionLoading(req.id);
    setError(null);
    try {
      const res = await apiPost<{ message: string }>(`/api/admin/access-requests/${req.id}/reject`, { reason });
      setSuccessMsg(res.data?.message ?? `Rejected ${req.name}`);
      setTimeout(() => setSuccessMsg(null), 5000);
      void fetchRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rejection failed");
    } finally {
      setActionLoading(null);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === "pending");
  const processedRequests = requests.filter((r) => r.status !== "pending");

  if (loading) {
    return (
      <Card><CardContent className="p-6 space-y-3">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </CardContent></Card>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-md border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">{error}</div>
      )}
      {successMsg && (
        <div className="rounded-md border border-emerald-500/20 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-400 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" /> {successMsg}
        </div>
      )}

      {/* Pending Requests */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-accent" />
            Pending Access Requests
            {pendingRequests.length > 0 && (
              <Badge variant="purple" size="sm">{pendingRequests.length}</Badge>
            )}
          </CardTitle>
          <CardDescription>Review and assign roles to new team members</CardDescription>
        </CardHeader>
        <CardContent>
          {pendingRequests.length === 0 ? (
            <div className="text-center py-8">
              <UserPlus className="h-8 w-8 text-muted mx-auto mb-2" />
              <p className="text-sm text-secondary">No pending requests</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pendingRequests.map((req) => (
                <div key={req.id} className="rounded-xl border border-[var(--border)] bg-bg-secondary/30 p-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="text-sm font-semibold text-foreground">{req.name}</h4>
                        <Badge variant="yellow" size="sm">Pending</Badge>
                      </div>
                      <p className="text-xs text-secondary">{req.email}</p>
                      {req.phone && <p className="text-xs text-muted mt-0.5">Phone: {req.phone}</p>}
                      {req.department && <p className="text-xs text-muted mt-0.5">Department: {req.department}</p>}
                      {req.reason && (
                        <div className="mt-2 rounded-md bg-bg-surface/50 px-3 py-2">
                          <p className="text-xs text-secondary">&quot;{req.reason}&quot;</p>
                        </div>
                      )}
                      <p className="text-[10px] text-muted mt-2">
                        Requested {new Date(req.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:w-[220px] shrink-0">
                      {/* Role selector */}
                      <select
                        value={selectedRoles[req.id] ?? ""}
                        onChange={(e) => setSelectedRoles((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        className="w-full rounded-lg border border-[var(--border)] bg-bg-secondary px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                      >
                        <option value="">Select role...</option>
                        {ROLES.map((r) => (
                          <option key={r.value} value={r.value}>{r.label}</option>
                        ))}
                      </select>

                      <Button
                        variant="primary"
                        size="sm"
                        className="w-full gap-1.5"
                        disabled={!selectedRoles[req.id] || actionLoading === req.id}
                        onClick={() => handleApprove(req)}
                      >
                        <Shield className="h-3.5 w-3.5" />
                        {actionLoading === req.id ? "Approving..." : "Approve"}
                      </Button>

                      <div className="flex gap-1.5">
                        <Input
                          placeholder="Rejection reason..."
                          value={rejectReason[req.id] ?? ""}
                          onChange={(e) => setRejectReason((prev) => ({ ...prev, [req.id]: e.target.value }))}
                          className="text-xs h-8"
                        />
                        <Button
                          variant="destructive"
                          size="sm"
                          className="shrink-0 h-8 px-2"
                          disabled={actionLoading === req.id}
                          onClick={() => handleReject(req)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Processed Requests */}
      {processedRequests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Previous Requests</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {processedRequests.slice(0, 20).map((req) => (
                <div key={req.id} className="flex items-center justify-between gap-3 py-2 border-b border-[var(--border)] last:border-0">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">{req.name} <span className="text-muted">({req.email})</span></p>
                    {req.reviewNote && <p className="text-xs text-muted mt-0.5 truncate">{req.reviewNote}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {req.assignedRole && (
                      <span className="text-[10px] bg-accent/10 text-accent px-2 py-0.5 rounded">
                        {req.assignedRole.replace(/_/g, " ")}
                      </span>
                    )}
                    <Badge
                      variant={req.status === "approved" ? "green" : "red"}
                      size="sm"
                    >
                      {req.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
