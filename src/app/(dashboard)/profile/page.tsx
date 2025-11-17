"use client";

import * as React from "react";
import {
  User,
  Mail,
  Shield,
  Send,
  Bell,
  BellOff,
  Lock,
  Clock,
  Save,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { UserAvatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { apiGet, apiPatch, ApiError } from "@/lib/api-client";

/* ── Types ────────────────────────────────────────────────────────────── */

interface ProfileData {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: string;
  readonly telegramChatId: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly lastLoginAt: string | null;
}

/* ── Page Component ────────────────────────────────────────────────────── */

export default function ProfilePage() {
  const [profile, setProfile] = React.useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [fetchError, setFetchError] = React.useState<string | null>(null);

  const fetchProfile = React.useCallback(async () => {
    try {
      setFetchError(null);
      const res = await apiGet<ProfileData>("/api/profile");
      if (res.success && res.data) {
        setProfile(res.data);
      }
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Failed to load profile";
      setFetchError(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  if (isLoading) {
    return <ProfileSkeleton />;
  }

  if (fetchError || !profile) {
    return (
      <div className="flex flex-col gap-6 max-w-3xl">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <AlertCircle className="h-5 w-5 text-error" />
              <p className="text-sm text-error">{fetchError ?? "Profile not found"}</p>
            </div>
            <Button variant="secondary" size="sm" className="mt-4" onClick={fetchProfile}>
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      {/* Page Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent/10">
          <User className="h-5 w-5 text-accent" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground">
            Profile
          </h1>
          <p className="text-sm text-secondary">
            Manage your account, notifications, and security
          </p>
        </div>
      </div>

      {/* Profile Info */}
      <ProfileInfoCard profile={profile} />

      {/* Telegram Linking */}
      <TelegramLinkCard
        telegramChatId={profile.telegramChatId}
        onSaved={fetchProfile}
      />

      {/* Notification Preferences */}
      <NotificationPreferencesCard />

      {/* Change Password */}
      <ChangePasswordCard />

      {/* Last Login */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-info/10">
              <Clock className="h-4 w-4 text-info" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Last Login</p>
              <p className="text-xs text-secondary">
                {profile.lastLoginAt
                  ? new Date(profile.lastLoginAt).toLocaleString("en-IL", {
                      dateStyle: "full",
                      timeStyle: "short",
                    })
                  : "Never"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

/* ── Profile Info Card ─────────────────────────────────────────────────── */

function ProfileInfoCard({ profile }: { readonly profile: ProfileData }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Account Information</CardTitle>
        <CardDescription>Your personal details and system role</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row items-start gap-6">
          <UserAvatar name={profile.name} size="xl" />
          <div className="flex-1 grid gap-4 sm:grid-cols-2 w-full">
            <div>
              <label className="text-xs text-muted mb-1 block">Full Name</label>
              <div className="flex items-center gap-2 h-[40px] px-3 rounded-md border border-[var(--border)] bg-bg-secondary">
                <User className="h-4 w-4 text-muted shrink-0" />
                <span className="text-sm text-foreground">{profile.name}</span>
              </div>
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">Email</label>
              <div className="flex items-center gap-2 h-[40px] px-3 rounded-md border border-[var(--border)] bg-bg-secondary">
                <Mail className="h-4 w-4 text-muted shrink-0" />
                <span className="text-sm text-foreground truncate">{profile.email}</span>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs text-muted mb-1 block">Role</label>
              <div className="flex items-center gap-2 h-[40px] px-3 rounded-md border border-[var(--border)] bg-bg-secondary">
                <Shield className="h-4 w-4 text-muted shrink-0" />
                <span className="text-sm text-foreground capitalize">{profile.role.replace(/_/g, " ")}</span>
                <Badge variant="purple" size="sm" className="ml-auto">
                  {profile.role}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ── Telegram Linking Card ─────────────────────────────────────────────── */

function TelegramLinkCard({
  telegramChatId,
  onSaved,
}: {
  readonly telegramChatId: string | null;
  readonly onSaved: () => void;
}) {
  const [telegramId, setTelegramId] = React.useState<string>(telegramChatId ?? "");
  const [saveStatus, setSaveStatus] = React.useState<"idle" | "saving" | "saved" | "error">(
    telegramChatId ? "saved" : "idle"
  );
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  async function handleSave() {
    if (!telegramId.trim()) return;

    setSaveStatus("saving");
    setErrorMsg(null);

    try {
      const res = await apiPatch("/api/profile", { telegramChatId: telegramId.trim() });
      if (res.success) {
        setSaveStatus("saved");
        onSaved();
      } else {
        setSaveStatus("error");
        setErrorMsg(res.error ?? "Failed to link Telegram");
      }
    } catch (err) {
      setSaveStatus("error");
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to link Telegram");
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-info" />
          <CardTitle>Telegram Integration</CardTitle>
        </div>
        <CardDescription>
          Link your Telegram account to receive real-time RFQ alerts
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <Input
              placeholder="@your_telegram_id"
              value={telegramId}
              onChange={(e) => {
                setTelegramId(e.target.value);
                setSaveStatus("idle");
                setErrorMsg(null);
              }}
              icon={<Send className="h-4 w-4" />}
            />
          </div>
          <Button
            variant={saveStatus === "saved" ? "secondary" : "primary"}
            size="md"
            onClick={handleSave}
            disabled={saveStatus === "saving" || !telegramId.trim()}
            className="gap-1.5 shrink-0"
          >
            {saveStatus === "saving" ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Saving...
              </>
            ) : saveStatus === "saved" ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                Linked
              </>
            ) : (
              "Link Telegram"
            )}
          </Button>
        </div>
        {saveStatus === "saved" ? (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-success/5 border border-success/20 px-3 py-2">
            <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
            <p className="text-xs text-success">
              Telegram account linked. You will receive alerts at {telegramId}.
            </p>
          </div>
        ) : null}
        {saveStatus === "error" && errorMsg ? (
          <div className="mt-3 flex items-center gap-2 rounded-md bg-error/5 border border-error/20 px-3 py-2">
            <AlertCircle className="h-4 w-4 text-error shrink-0" />
            <p className="text-xs text-error">{errorMsg}</p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

/* ── Notification Preferences Card ─────────────────────────────────────── */

function NotificationPreferencesCard() {
  const [prefs, setPrefs] = React.useState({
    emailNotifications: true,
    telegramNotifications: true,
    newRfqAlerts: true,
    slaWarnings: true,
    dailyDigest: false,
    dndStart: "22:00",
    dndEnd: "07:00",
  });
  const [saving, setSaving] = React.useState(false);
  const [saveResult, setSaveResult] = React.useState<"idle" | "saved" | "error">("idle");
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);

  function updatePref(key: keyof typeof prefs, value: boolean | string) {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    setSaveResult("idle");
  }

  async function handleSave() {
    setSaving(true);
    setSaveResult("idle");
    setErrorMsg(null);

    try {
      const res = await apiPatch("/api/profile", {
        notificationPreferences: prefs,
      });
      if (res.success) {
        setSaveResult("saved");
      } else {
        setSaveResult("error");
        setErrorMsg(res.error ?? "Failed to save preferences");
      }
    } catch (err) {
      setSaveResult("error");
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to save preferences");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-warning" />
          <CardTitle>Notification Preferences</CardTitle>
        </div>
        <CardDescription>Control how and when you receive notifications</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-4">
          <ToggleRow
            title="Email Notifications"
            description="Receive notification emails for important events"
            checked={prefs.emailNotifications}
            onChange={(v) => updatePref("emailNotifications", v)}
          />
          <Separator />
          <ToggleRow
            title="Telegram Notifications"
            description="Send critical alerts via Telegram bot"
            checked={prefs.telegramNotifications}
            onChange={(v) => updatePref("telegramNotifications", v)}
          />
          <Separator />
          <ToggleRow
            title="New RFQ Alerts"
            description="Get notified when new RFQs are assigned to you"
            checked={prefs.newRfqAlerts}
            onChange={(v) => updatePref("newRfqAlerts", v)}
          />
          <Separator />
          <ToggleRow
            title="SLA Warning Alerts"
            description="Get alerted when an RFQ approaches its SLA deadline"
            checked={prefs.slaWarnings}
            onChange={(v) => updatePref("slaWarnings", v)}
          />
          <Separator />
          <ToggleRow
            title="Daily Digest"
            description="Receive a daily summary email at 08:00"
            checked={prefs.dailyDigest}
            onChange={(v) => updatePref("dailyDigest", v)}
          />
          <Separator />

          {/* DND Window */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <BellOff className="h-4 w-4 text-muted" />
              <p className="text-sm font-medium text-foreground">Do Not Disturb Window</p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="text-xs text-muted mb-1 block">Start Time</label>
                <Input
                  type="time"
                  value={prefs.dndStart}
                  onChange={(e) => updatePref("dndStart", e.target.value)}
                />
              </div>
              <span className="text-muted text-sm mt-5">to</span>
              <div className="flex-1">
                <label className="text-xs text-muted mb-1 block">End Time</label>
                <Input
                  type="time"
                  value={prefs.dndEnd}
                  onChange={(e) => updatePref("dndEnd", e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        {saveResult === "saved" ? (
          <div className="mt-4 flex items-center gap-2 rounded-md bg-success/5 border border-success/20 px-3 py-2">
            <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
            <p className="text-xs text-success">Preferences saved successfully.</p>
          </div>
        ) : null}
        {saveResult === "error" && errorMsg ? (
          <div className="mt-4 flex items-center gap-2 rounded-md bg-error/5 border border-error/20 px-3 py-2">
            <AlertCircle className="h-4 w-4 text-error shrink-0" />
            <p className="text-xs text-error">{errorMsg}</p>
          </div>
        ) : null}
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
          {saving ? "Saving..." : "Save Preferences"}
        </Button>
      </CardFooter>
    </Card>
  );
}

/* ── Change Password Card ──────────────────────────────────────────────── */

function ChangePasswordCard() {
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [success, setSuccess] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    setSaving(true);

    try {
      const res = await apiPatch("/api/profile", {
        currentPassword,
        newPassword,
      });

      if (res.success) {
        setSuccess(true);
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      } else {
        setError(res.error ?? "Failed to update password");
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update password");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-error" />
          <CardTitle>Change Password</CardTitle>
        </div>
        <CardDescription>Update your account password</CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent>
          <div className="flex flex-col gap-4">
            <div>
              <label className="text-xs text-muted mb-1 block">Current Password</label>
              <Input
                type="password"
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setError(null);
                  setSuccess(false);
                }}
                icon={<Lock className="h-4 w-4" />}
              />
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">New Password</label>
              <Input
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setError(null);
                  setSuccess(false);
                }}
                icon={<Lock className="h-4 w-4" />}
              />
            </div>
            <div>
              <label className="text-xs text-muted mb-1 block">Confirm New Password</label>
              <Input
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setError(null);
                  setSuccess(false);
                }}
                icon={<Lock className="h-4 w-4" />}
              />
            </div>
            {error ? (
              <div className="flex items-center gap-2 rounded-md bg-error/5 border border-error/20 px-3 py-2">
                <AlertCircle className="h-4 w-4 text-error shrink-0" />
                <p className="text-xs text-error">{error}</p>
              </div>
            ) : null}
            {success ? (
              <div className="flex items-center gap-2 rounded-md bg-success/5 border border-success/20 px-3 py-2">
                <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                <p className="text-xs text-success">Password updated successfully.</p>
              </div>
            ) : null}
          </div>
        </CardContent>
        <CardFooter>
          <Button
            type="submit"
            variant="destructive"
            size="sm"
            className="ml-auto gap-1.5"
            disabled={!currentPassword || !newPassword || !confirmPassword || saving}
          >
            {saving ? (
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            {saving ? "Updating..." : "Update Password"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

/* ── Toggle Row ────────────────────────────────────────────────────────── */

function ToggleRow({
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
    </div>
  );
}

/* ── Loading Skeleton ──────────────────────────────────────────────────── */

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <div>
        <Skeleton className="h-8 w-32" />
        <Skeleton className="mt-2 h-4 w-64" />
      </div>
      <Skeleton className="h-[200px] rounded-lg" />
      <Skeleton className="h-[160px] rounded-lg" />
      <Skeleton className="h-[400px] rounded-lg" />
      <Skeleton className="h-[280px] rounded-lg" />
      <Skeleton className="h-[60px] rounded-lg" />
    </div>
  );
}
