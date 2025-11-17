"use client";

import * as React from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { UserPlus, KeyRound, CheckCircle2 } from "lucide-react";

type Step = "verify" | "set-password" | "done";

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export default function AcceptInvitePage() {
  return (
    <React.Suspense fallback={<div className="flex items-center justify-center py-20 text-sm text-secondary">Loading...</div>}>
      <AcceptInviteContent />
    </React.Suspense>
  );
}

function AcceptInviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") ?? "";

  const [email, setEmail] = React.useState(emailParam);
  const [otp, setOtp] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [step, setStep] = React.useState<Step>("verify");
  const [roleName, setRoleName] = React.useState("");

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp, type: "invite" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Invalid code");
        return;
      }
      if (data.data?.metadata) {
        try {
          const meta = JSON.parse(data.data.metadata);
          setRoleName(meta.role?.replace(/_/g, " ").replace(/\b\w/g, (c: string) => c.toUpperCase()) ?? "");
        } catch { /* ignore */ }
      }
      setStep("set-password");
    } catch {
      setError("Verification failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: otp, newPassword: password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to set password");
        return;
      }
      setStep("done");
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-8">
      <div className="flex flex-col items-center gap-4">
        <div className={cn(
          "flex h-12 w-12 items-center justify-center",
          "rounded-xl bg-accent shadow-glow",
          "font-display text-xl font-bold text-white",
        )}>
          N
        </div>
        <div className="text-center">
          <h1 className="font-display text-2xl font-bold text-foreground tracking-tight">
            {step === "verify" && "Accept Your Invite"}
            {step === "set-password" && "Set Your Password"}
            {step === "done" && "You're All Set!"}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {step === "verify" && `Enter the 6-digit code sent to ${email || "your email"}`}
            {step === "set-password" && `Welcome${roleName ? ` as ${roleName}` : ""}! Choose your password.`}
            {step === "done" && "Your account is ready. Sign in to get started."}
          </p>
        </div>
      </div>

      <Card className={cn(
        "w-full",
        "border-[var(--border-hover)] bg-bg-elevated/80 glass shadow-lg",
      )}>
        <CardContent className="px-6 py-6">
          {error && (
            <div className="mb-5 rounded-md border border-error/20 bg-error/5 px-4 py-3 text-sm text-error animate-slide-in-top" role="alert">
              {error}
            </div>
          )}

          {step === "verify" && (
            <form onSubmit={handleVerify} className="flex flex-col gap-5">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <UserPlus className="h-6 w-6 text-accent" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-foreground">Email</label>
                <Input
                  type="email"
                  placeholder="Your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus={!emailParam}
                  disabled={loading || !!emailParam}
                  className={emailParam ? "opacity-60" : ""}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-sm font-medium text-foreground">Invite code</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  placeholder="Enter 6-digit code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  maxLength={6}
                  required
                  autoFocus={!!emailParam}
                  disabled={loading}
                  className="text-center text-lg tracking-[0.3em] font-mono"
                />
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={loading || otp.length !== 6 || !email}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Verifying...</span></div> : "Verify invite"}
              </Button>
            </form>
          )}

          {step === "set-password" && (
            <form onSubmit={handleSetPassword} className="flex flex-col gap-5">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <KeyRound className="h-6 w-6 text-accent" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="inv-pass" className="text-sm font-medium text-foreground">Password</label>
                <Input id="inv-pass" type="password" placeholder="Min 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus disabled={loading} minLength={8} />
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="inv-confirm" className="text-sm font-medium text-foreground">Confirm password</label>
                <Input id="inv-confirm" type="password" placeholder="Re-enter password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required disabled={loading} minLength={8} />
                {confirmPassword && password !== confirmPassword && (
                  <p className="text-xs text-error">Passwords don't match</p>
                )}
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={loading || password.length < 8 || password !== confirmPassword}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Setting up...</span></div> : "Set password & activate"}
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="flex flex-col items-center gap-5 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              </div>
              <p className="text-sm text-center text-secondary">
                Your account is active. Sign in to start using Nicast CRM.
              </p>
              <Button variant="primary" className="w-full" onClick={() => router.push("/login")}>
                Go to sign in
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-2xs text-muted">
        Nicast RFQ-CRM &middot; Powered by AI
      </p>
    </div>
  );
}
