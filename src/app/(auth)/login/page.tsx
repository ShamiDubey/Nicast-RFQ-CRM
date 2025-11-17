"use client";

import * as React from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowLeft, Mail, KeyRound, ShieldCheck, CheckCircle2 } from "lucide-react";

/* ── Types ────────────────────────────────────────────────────────────── */

type AuthView = "login" | "forgot" | "otp" | "new-password" | "success";

/* ── Spinner ──────────────────────────────────────────────────────────── */

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

/* ── OTP Input ────────────────────────────────────────────────────────── */

function OTPInput({
  value,
  onChange,
  disabled,
}: {
  readonly value: string;
  readonly onChange: (val: string) => void;
  readonly disabled: boolean;
}) {
  const inputRefs = React.useRef<(HTMLInputElement | null)[]>([]);

  const handleChange = (index: number, char: string) => {
    if (!/^\d*$/.test(char)) return;
    const newValue = value.split("");
    newValue[index] = char;
    const joined = newValue.join("").slice(0, 6);
    onChange(joined);
    if (char && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !value[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  return (
    <div className="flex justify-center gap-2.5">
      {Array.from({ length: 6 }).map((_, i) => (
        <input
          key={i}
          ref={(el) => { inputRefs.current[i] = el; }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={value[i] ?? ""}
          onChange={(e) => handleChange(i, e.target.value)}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onPaste={i === 0 ? handlePaste : undefined}
          disabled={disabled}
          className={cn(
            "h-12 w-10 sm:h-14 sm:w-12 rounded-lg border text-center text-xl font-bold",
            "bg-bg-secondary border-[var(--border)] text-foreground",
            "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20",
            "transition-all duration-200",
            disabled && "opacity-50 cursor-not-allowed",
          )}
          autoFocus={i === 0}
        />
      ))}
    </div>
  );
}

/* ── Step Indicator ───────────────────────────────────────────────────── */

function StepDots({ current, total }: { readonly current: number; readonly total: number }) {
  return (
    <div className="flex justify-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <div
          key={i}
          className={cn(
            "h-1.5 rounded-full transition-all duration-300",
            i === current ? "w-6 bg-accent" : i < current ? "w-1.5 bg-accent/40" : "w-1.5 bg-faint",
          )}
        />
      ))}
    </div>
  );
}

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function LoginPage() {
  const router = useRouter();

  // Shared state
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [view, setView] = React.useState<AuthView>("login");

  // ── Login ──────────────────────────────────────────────────────────

  const handleLogin = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setLoading(true);
      try {
        const result = await signIn("credentials", {
          email,
          password,
          redirect: false,
        });
        if (result?.error) {
          setError("Invalid email or password");
          return;
        }
        router.push("/dashboard");
        router.refresh();
      } catch {
        setError("Something went wrong. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [email, password, router],
  );

  // ── Forgot Password ───────────────────────────────────────────────

  const handleForgotPassword = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to send code");
          return;
        }
        setView("otp");
      } catch {
        setError("Network error. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [email],
  );

  // ── Verify OTP ────────────────────────────────────────────────────

  const handleVerifyOTP = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (otp.length !== 6) return;
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/auth/verify-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code: otp, type: "password_reset" }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Invalid code");
          return;
        }
        setView("new-password");
      } catch {
        setError("Verification failed. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [email, otp],
  );

  // ── Reset Password ────────────────────────────────────────────────

  const handleResetPassword = React.useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (newPassword !== confirmPassword) {
        setError("Passwords don't match");
        return;
      }
      if (newPassword.length < 8) {
        setError("Password must be at least 8 characters");
        return;
      }
      setError(null);
      setLoading(true);
      try {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code: otp, newPassword }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Reset failed");
          return;
        }
        setView("success");
      } catch {
        setError("Password reset failed. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [email, otp, newPassword, confirmPassword],
  );

  // ── Navigation Helpers ────────────────────────────────────────────

  const goBack = () => {
    setError(null);
    setOtp("");
    if (view === "otp") setView("forgot");
    else if (view === "new-password") setView("otp");
    else if (view === "forgot") setView("login");
    else setView("login");
  };

  const resetAll = () => {
    setView("login");
    setError(null);
    setOtp("");
    setNewPassword("");
    setConfirmPassword("");
  };

  // ── Render ────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col items-center gap-8">
      {/* Logo + Branding */}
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
            {view === "login" && "Welcome back"}
            {view === "forgot" && "Reset password"}
            {view === "otp" && "Check your email"}
            {view === "new-password" && "New password"}
            {view === "success" && "All set!"}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {view === "login" && "Sign in to your Nicast RFQ-CRM account"}
            {view === "forgot" && "We'll send a 6-digit code to your email"}
            {view === "otp" && `Enter the code sent to ${email}`}
            {view === "new-password" && "Choose a strong password for your account"}
            {view === "success" && "Your password has been reset successfully"}
          </p>
        </div>
      </div>

      {/* Step Dots (only in reset flow) */}
      {["forgot", "otp", "new-password", "success"].includes(view) && (
        <StepDots
          current={
            view === "forgot" ? 0 : view === "otp" ? 1 : view === "new-password" ? 2 : 3
          }
          total={4}
        />
      )}

      {/* Card */}
      <Card className={cn(
        "w-full",
        "border-[var(--border-hover)] bg-bg-elevated/80 glass",
        "shadow-lg",
      )}>
        <CardContent className="px-6 py-6">
          {/* Error */}
          {error && (
            <div className={cn(
              "mb-5 rounded-md border border-error/20 bg-error/5 px-4 py-3",
              "text-sm text-error animate-slide-in-top",
            )} role="alert">
              {error}
            </div>
          )}

          {/* ── LOGIN VIEW ────────────────────────────────────────── */}
          {view === "login" && (
            <form onSubmit={handleLogin} className="flex flex-col gap-5">
              <div className="flex flex-col gap-2">
                <label htmlFor="email" className="text-sm font-medium text-foreground">Email</label>
                <Input
                  id="email"
                  type="email"
                  placeholder="you@nicast.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  autoFocus
                  disabled={loading}
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="text-sm font-medium text-foreground">Password</label>
                  <button
                    type="button"
                    onClick={() => { setError(null); setView("forgot"); }}
                    className="text-xs text-accent transition-colors hover:text-accent-hover"
                    tabIndex={-1}
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete="current-password"
                  disabled={loading}
                />
              </div>

              <Button type="submit" variant="primary" className="mt-1 w-full" disabled={loading || !email || !password}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Signing in...</span></div> : "Sign in"}
              </Button>

              <div className="text-center pt-2 border-t border-[var(--border)]">
                <p className="text-xs text-secondary">
                  Don&apos;t have an account?{" "}
                  <a href="/request-access" className="text-accent hover:text-accent-hover font-medium transition-colors">
                    Request Access
                  </a>
                </p>
              </div>
            </form>
          )}

          {/* ── FORGOT PASSWORD VIEW ──────────────────────────────── */}
          {view === "forgot" && (
            <form onSubmit={handleForgotPassword} className="flex flex-col gap-5">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <Mail className="h-6 w-6 text-accent" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="reset-email" className="text-sm font-medium text-foreground">Email address</label>
                <Input
                  id="reset-email"
                  type="email"
                  placeholder="you@nicast.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoFocus
                  disabled={loading}
                />
              </div>

              <Button type="submit" variant="primary" className="w-full" disabled={loading || !email}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Sending code...</span></div> : "Send reset code"}
              </Button>

              <button type="button" onClick={goBack} className="flex items-center justify-center gap-1.5 text-xs text-secondary hover:text-foreground transition-colors">
                <ArrowLeft className="h-3 w-3" /> Back to sign in
              </button>
            </form>
          )}

          {/* ── OTP VERIFICATION VIEW ─────────────────────────────── */}
          {view === "otp" && (
            <form onSubmit={handleVerifyOTP} className="flex flex-col gap-5">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <KeyRound className="h-6 w-6 text-accent" />
                </div>
              </div>

              <OTPInput value={otp} onChange={setOtp} disabled={loading} />

              <Button type="submit" variant="primary" className="w-full" disabled={loading || otp.length !== 6}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Verifying...</span></div> : "Verify code"}
              </Button>

              <div className="flex items-center justify-between">
                <button type="button" onClick={goBack} className="flex items-center gap-1.5 text-xs text-secondary hover:text-foreground transition-colors">
                  <ArrowLeft className="h-3 w-3" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => { setOtp(""); handleForgotPassword({ preventDefault: () => {} } as React.FormEvent); }}
                  className="text-xs text-accent hover:text-accent-hover transition-colors"
                >
                  Resend code
                </button>
              </div>
            </form>
          )}

          {/* ── NEW PASSWORD VIEW ─────────────────────────────────── */}
          {view === "new-password" && (
            <form onSubmit={handleResetPassword} className="flex flex-col gap-5">
              <div className="flex justify-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <ShieldCheck className="h-6 w-6 text-accent" />
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="new-pass" className="text-sm font-medium text-foreground">New password</label>
                <Input
                  id="new-pass"
                  type="password"
                  placeholder="Min 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  autoFocus
                  disabled={loading}
                  minLength={8}
                />
              </div>

              <div className="flex flex-col gap-2">
                <label htmlFor="confirm-pass" className="text-sm font-medium text-foreground">Confirm password</label>
                <Input
                  id="confirm-pass"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  disabled={loading}
                  minLength={8}
                />
                {confirmPassword && newPassword !== confirmPassword && (
                  <p className="text-xs text-error">Passwords don't match</p>
                )}
              </div>

              <Button
                type="submit"
                variant="primary"
                className="w-full"
                disabled={loading || newPassword.length < 8 || newPassword !== confirmPassword}
              >
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Resetting...</span></div> : "Reset password"}
              </Button>

              <button type="button" onClick={goBack} className="flex items-center justify-center gap-1.5 text-xs text-secondary hover:text-foreground transition-colors">
                <ArrowLeft className="h-3 w-3" /> Back
              </button>
            </form>
          )}

          {/* ── SUCCESS VIEW ──────────────────────────────────────── */}
          {view === "success" && (
            <div className="flex flex-col items-center gap-5 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              </div>
              <p className="text-sm text-center text-secondary">
                Your password has been updated. You can now sign in with your new password.
              </p>
              <Button variant="primary" className="w-full" onClick={resetAll}>
                Back to sign in
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Footer */}
      <p className="text-center text-2xs text-muted">
        Nicast RFQ-CRM &middot; Powered by AI
      </p>
    </div>
  );
}
