"use client";

import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { UserPlus, ArrowLeft, CheckCircle2 } from "lucide-react";

function Spinner() {
  return (
    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export default function RequestAccessPage() {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [department, setDepartment] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone: phone || undefined, department: department || undefined, reason: reason || undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Request failed");
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error. Please try again.");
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
            {submitted ? "Request Submitted" : "Request Access"}
          </h1>
          <p className="mt-1 text-sm text-secondary">
            {submitted
              ? "Your request has been sent to the admin for review"
              : "Fill in your details. An admin will review and assign your role."}
          </p>
        </div>
      </div>

      <Card className={cn(
        "w-full max-w-md",
        "border-[var(--border-hover)] bg-bg-elevated/80 glass shadow-lg",
      )}>
        <CardContent className="px-6 py-6">
          {error && (
            <div className="mb-5 rounded-md border border-error/20 bg-error/5 px-4 py-3 text-sm text-error animate-slide-in-top" role="alert">
              {error}
            </div>
          )}

          {submitted ? (
            <div className="flex flex-col items-center gap-5 py-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10 border border-emerald-500/20">
                <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              </div>
              <div className="text-center space-y-2">
                <p className="text-sm text-foreground font-medium">We've notified the administrator</p>
                <p className="text-xs text-secondary">
                  You'll receive an email at <strong className="text-foreground">{email}</strong> once
                  your request is reviewed. This usually takes less than 24 hours.
                </p>
              </div>
              <div className="w-full space-y-3 pt-2">
                <div className="rounded-lg bg-bg-secondary/50 border border-[var(--border)] p-3">
                  <p className="text-[11px] text-muted uppercase tracking-wider font-medium mb-2">What happens next</p>
                  <div className="space-y-2">
                    {["Admin reviews your request", "Admin assigns your role (Marketing, QNPD, etc.)", "You receive an email with a setup code", "You set your password and you're in"].map((step, i) => (
                      <div key={step} className="flex items-start gap-2">
                        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-[10px] font-bold text-accent">{i + 1}</span>
                        <span className="text-xs text-secondary">{step}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <Link href="/login">
                  <Button variant="secondary" className="w-full">
                    Back to sign in
                  </Button>
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="flex justify-center mb-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 border border-accent/20">
                  <UserPlus className="h-6 w-6 text-accent" />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-foreground">Full Name *</label>
                <Input placeholder="Rajesh Kumar" value={name} onChange={(e) => setName(e.target.value)} required disabled={loading} />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-foreground">Work Email *</label>
                <Input type="email" placeholder="rajesh@company.com" value={email} onChange={(e) => setEmail(e.target.value)} required disabled={loading} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">Phone</label>
                  <Input placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} disabled={loading} />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-medium text-foreground">Department</label>
                  <Input placeholder="Marketing / QNPD" value={department} onChange={(e) => setDepartment(e.target.value)} disabled={loading} />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-foreground">Why do you need access?</label>
                <textarea
                  placeholder="I'm joining the marketing team and need to review incoming RFQs..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={loading}
                  rows={3}
                  className={cn(
                    "w-full rounded-lg border px-3 py-2 text-sm",
                    "bg-bg-secondary border-[var(--border)] text-foreground placeholder:text-muted",
                    "focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20",
                    "resize-none",
                  )}
                />
              </div>

              <Button type="submit" variant="primary" className="w-full mt-1" disabled={loading || !name || !email}>
                {loading ? <div className="flex items-center gap-2"><Spinner /><span>Submitting...</span></div> : "Submit Request"}
              </Button>

              <Link href="/login" className="flex items-center justify-center gap-1.5 text-xs text-secondary hover:text-foreground transition-colors">
                <ArrowLeft className="h-3 w-3" /> Back to sign in
              </Link>
            </form>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-2xs text-muted">
        Nicast RFQ-CRM &middot; Powered by AI
      </p>
    </div>
  );
}
