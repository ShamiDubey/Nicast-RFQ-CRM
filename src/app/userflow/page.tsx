"use client";

import * as React from "react";
import Link from "next/link";
import {
  Mail,
  Brain,
  Users,
  FileText,
  Shield,
  Zap,
  Clock,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Bell,
  Lock,
  UserPlus,
  KeyRound,
  BarChart3,
  Send,
  Eye,
  AlertTriangle,
  TrendingUp,
  Handshake,
} from "lucide-react";

/* ── Flow Step Component ──────────────────────────────────────────────── */

function FlowStep({
  number,
  title,
  description,
  icon: Icon,
  color = "indigo",
  children,
}: {
  readonly number: string;
  readonly title: string;
  readonly description: string;
  readonly icon: React.ElementType;
  readonly color?: "indigo" | "purple" | "emerald" | "amber" | "red" | "blue";
  readonly children?: React.ReactNode;
}) {
  const colorMap = {
    indigo: { bg: "bg-indigo-500/10", border: "border-indigo-500/20", text: "text-indigo-400", dot: "bg-indigo-500" },
    purple: { bg: "bg-purple-500/10", border: "border-purple-500/20", text: "text-purple-400", dot: "bg-purple-500" },
    emerald: { bg: "bg-emerald-500/10", border: "border-emerald-500/20", text: "text-emerald-400", dot: "bg-emerald-500" },
    amber: { bg: "bg-amber-500/10", border: "border-amber-500/20", text: "text-amber-400", dot: "bg-amber-500" },
    red: { bg: "bg-red-500/10", border: "border-red-500/20", text: "text-red-400", dot: "bg-red-500" },
    blue: { bg: "bg-blue-500/10", border: "border-blue-500/20", text: "text-blue-400", dot: "bg-blue-500" },
  };
  const c = colorMap[color];

  return (
    <div className="relative">
      <div className="flex gap-4 sm:gap-6">
        {/* Timeline */}
        <div className="flex flex-col items-center">
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${c.bg} border ${c.border}`}>
            <Icon className={`h-5 w-5 ${c.text}`} />
          </div>
          <div className="w-px flex-1 bg-gradient-to-b from-white/10 to-transparent min-h-[24px]" />
        </div>

        {/* Content */}
        <div className="flex-1 pb-10">
          <div className="flex items-center gap-3 mb-2">
            <span className={`text-[10px] font-bold uppercase tracking-[0.2em] ${c.text}`}>Step {number}</span>
            <div className={`h-1 w-1 rounded-full ${c.dot}`} />
          </div>
          <h3 className="text-lg font-bold text-white mb-2">{title}</h3>
          <p className="text-sm leading-relaxed text-[#a0a0b8] mb-4">{description}</p>
          {children}
        </div>
      </div>
    </div>
  );
}

/* ── Decision Branch ──────────────────────────────────────────────────── */

function DecisionBranch({
  branches,
}: {
  readonly branches: readonly {
    readonly label: string;
    readonly outcome: string;
    readonly type: "positive" | "negative" | "neutral" | "warning";
  }[];
}) {
  const typeStyles = {
    positive: "border-emerald-500/20 bg-emerald-500/[0.05]",
    negative: "border-red-500/20 bg-red-500/[0.05]",
    neutral: "border-blue-500/20 bg-blue-500/[0.05]",
    warning: "border-amber-500/20 bg-amber-500/[0.05]",
  };
  const typeIcons = {
    positive: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />,
    negative: <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />,
    neutral: <ArrowRight className="h-3.5 w-3.5 text-blue-400 shrink-0" />,
    warning: <AlertTriangle className="h-3.5 w-3.5 text-amber-400 shrink-0" />,
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {branches.map((b) => (
        <div key={b.label} className={`rounded-lg border p-3 ${typeStyles[b.type]}`}>
          <div className="flex items-start gap-2">
            {typeIcons[b.type]}
            <div>
              <p className="text-xs font-semibold text-white">{b.label}</p>
              <p className="text-[11px] text-[#a0a0b8] mt-0.5">{b.outcome}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── AI Feature Card ──────────────────────────────────────────────────── */

function AIFeatureCard({
  items,
}: {
  readonly items: readonly { readonly label: string; readonly desc: string }[];
}) {
  return (
    <div className="rounded-xl border border-indigo-500/15 bg-indigo-500/[0.03] p-4 mb-4">
      <div className="flex items-center gap-2 mb-3">
        <Brain className="h-4 w-4 text-indigo-400" />
        <span className="text-xs font-semibold text-indigo-300 uppercase tracking-wider">AI Shows Before Human Decides</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.label} className="flex items-start gap-2">
            <div className="mt-1 h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
            <div>
              <span className="text-xs font-medium text-white">{item.label}:</span>{" "}
              <span className="text-[11px] text-[#6b6b82]">{item.desc}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── SLA Badge ────────────────────────────────────────────────────────── */

function SLABadge({ hours, days }: { readonly hours: number; readonly days: number }) {
  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.05] px-3 py-1.5 mb-4">
      <Clock className="h-3.5 w-3.5 text-amber-400" />
      <span className="text-xs font-semibold text-amber-300">SLA: {hours} business hours ({days} days)</span>
    </div>
  );
}

/* ── Notification Matrix Row ──────────────────────────────────────────── */

function NotifRow({
  tag,
  recipient,
  channel,
  urgency,
}: {
  readonly tag: string;
  readonly recipient: string;
  readonly channel: string;
  readonly urgency: "critical" | "high" | "normal" | "low";
}) {
  const urgencyColors = {
    critical: "text-red-400 bg-red-500/10",
    high: "text-amber-400 bg-amber-500/10",
    normal: "text-blue-400 bg-blue-500/10",
    low: "text-[#6b6b82] bg-white/5",
  };
  return (
    <div className="flex items-center gap-3 py-2 border-b border-white/[0.04] last:border-0">
      <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${urgencyColors[urgency]}`}>{tag}</span>
      <span className="flex-1 text-xs text-[#a0a0b8]">{recipient}</span>
      <span className="text-[10px] text-[#6b6b82]">{channel}</span>
    </div>
  );
}

/* ── Role Permission Dot ──────────────────────────────────────────────── */

function Dot({ yes }: { readonly yes: boolean }) {
  return yes
    ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 mx-auto" />
    : <div className="h-3.5 w-3.5 rounded-full border border-white/10 mx-auto" />;
}

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function UserFlowPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white antialiased">
      {/* Nav */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/[0.06] bg-[#0a0a0f]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold">N</div>
            <span className="text-lg font-bold tracking-tight">Nicast</span>
            <span className="text-xs text-[#6b6b82] hidden sm:inline">/ Platform Flow</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/features" className="text-xs text-[#a0a0b8] hover:text-white transition-colors">Features</Link>
            <Link href="/login" className="rounded-lg bg-indigo-500 px-4 py-2 text-xs font-medium hover:bg-indigo-400 transition-colors">Sign In</Link>
          </div>
        </div>
      </nav>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 pt-28 pb-20">

        {/* ═══════════════════════════════════════════════════════════════
            HERO
        ═══════════════════════════════════════════════════════════════ */}
        <div className="text-center mb-20">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/[0.08] px-4 py-1.5">
            <Zap className="h-3.5 w-3.5 text-indigo-400" />
            <span className="text-xs font-medium text-indigo-300">Complete Platform Walkthrough</span>
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
            How Nicast RFQ-CRM <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-emerald-400 bg-clip-text text-transparent">Works</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-[#a0a0b8] leading-relaxed">
            Every stage of the RFQ lifecycle — from the moment a client email arrives to the moment a signed quotation PDF is dispatched. AI-assisted at every step, deadline-enforced by the system.
          </p>

          {/* Pipeline overview */}
          <div className="mt-10 flex flex-wrap items-center justify-center gap-2 text-xs font-medium">
            {[
              { label: "Email", color: "text-indigo-400" },
              { label: "AI Parse", color: "text-indigo-400" },
              { label: "Marketing", color: "text-purple-400" },
              { label: "QNPD", color: "text-blue-400" },
              { label: "Admin", color: "text-amber-400" },
              { label: "Negotiation", color: "text-amber-400" },
              { label: "PDF + Email", color: "text-emerald-400" },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                <span className={`rounded-md border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 ${s.color}`}>{s.label}</span>
                {i < 6 && <ArrowRight className="h-3 w-3 text-[#3e3e50]" />}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 0 — USER ONBOARDING
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.06] text-xs font-bold text-[#6b6b82]">0</div>
            <h2 className="text-xl font-bold">User Onboarding</h2>
            <span className="text-xs text-[#6b6b82] bg-white/[0.03] px-2 py-0.5 rounded">Before anything starts</span>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Admin Login */}
            <div className="rounded-2xl border border-white/[0.06] bg-[#12121a] p-6">
              <div className="flex items-center gap-3 mb-4">
                <Lock className="h-5 w-5 text-indigo-400" />
                <h3 className="text-base font-bold">Admin (You)</h3>
              </div>
              <div className="space-y-3 text-sm text-[#a0a0b8]">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/10 text-[10px] font-bold text-indigo-400">1</span>
                  <span>Go to <code className="text-xs bg-white/5 px-1.5 py-0.5 rounded">/login</code></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-500/10 text-[10px] font-bold text-indigo-400">2</span>
                  <span>Enter email + password → Full access to everything</span>
                </div>
              </div>
            </div>

            {/* Team Member Flow */}
            <div className="rounded-2xl border border-white/[0.06] bg-[#12121a] p-6">
              <div className="flex items-center gap-3 mb-4">
                <UserPlus className="h-5 w-5 text-purple-400" />
                <h3 className="text-base font-bold">New Team Members</h3>
              </div>
              <div className="space-y-3 text-sm text-[#a0a0b8]">
                {[
                  "Click \"Request Access\" on login page",
                  "Fill: Name, Email, Phone, Department, Reason",
                  "Submit → Admin gets email notification",
                  "Admin reviews → Picks role → Approves",
                  "User gets OTP email → Sets password",
                  "Account active → Login with their email",
                ].map((step, i) => (
                  <div key={step} className="flex items-start gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-purple-500/10 text-[10px] font-bold text-purple-400">{i + 1}</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg border border-amber-500/20 bg-amber-500/[0.04] p-3">
                <p className="text-[11px] text-amber-300 font-medium">Nobody picks their own role. Admin assigns it. No public signup.</p>
              </div>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 1 — EMAIL INTAKE
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-xs font-bold text-indigo-400">1</div>
            <h2 className="text-xl font-bold">RFQ Arrives — Email Intake</h2>
          </div>

          <FlowStep number="1.1" title="Client Sends Email" description="Client sends an email to tdev7143@gmail.com with part requirements, specifications, and attachments (2D drawings, 3D models, data sheets)." icon={Mail} color="indigo">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 mb-3">
              <p className="text-[11px] text-[#6b6b82] uppercase tracking-wider font-medium mb-2">Attachments Supported</p>
              <div className="flex flex-wrap gap-1.5">
                {["2D Drawing (PDF/DWG)", "3D Model (STEP/IGES)", "Data Sheet", "Scanned PDF (OCR)"].map((a) => (
                  <span key={a} className="text-[10px] bg-indigo-500/10 text-indigo-300 px-2 py-0.5 rounded">{a}</span>
                ))}
              </div>
            </div>
          </FlowStep>

          <FlowStep number="1.2" title="AI Parses Everything" description="Claude AI reads the raw email and extracts all structured fields — including scanned PDFs via computer vision. Zero manual data entry." icon={Brain} color="indigo">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 mb-3">
              <p className="text-[11px] text-[#6b6b82] uppercase tracking-wider font-medium mb-2">Fields Extracted</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {["Part Name", "Part Number", "Material / Model", "Yearly Volume", "Target Date", "Part Weight", "Surface Finish", "Tolerance Grade", "Client Name", "Client Email", "Company"].map((f) => (
                  <div key={f} className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3 w-3 text-emerald-400 shrink-0" />
                    <span className="text-[11px] text-[#a0a0b8]">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          </FlowStep>

          <FlowStep number="1.3" title="System Creates Records" description="RFQ record created with project number NCPT-YY-DD-MM-NNN. Client auto-detected or created. Embedding generated for duplicate detection. SLA timer starts." icon={FileText} color="indigo">
            <DecisionBranch branches={[
              { label: "All Fields Present", outcome: "Status → Marketing Review. SLA timer starts (48hr).", type: "positive" },
              { label: "Fields Missing", outcome: "Status → Pending Client Input. Auto-reply email sent asking for missing info.", type: "warning" },
              { label: "Duplicate Detected (>92%)", outcome: "Admin gets [AI FLAG] alert. RFQ held for manual review.", type: "neutral" },
              { label: "Not an RFQ", outcome: "Email skipped. Logged as non-RFQ. No record created.", type: "negative" },
            ]} />
          </FlowStep>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 2 — MARKETING REVIEW
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20 text-xs font-bold text-purple-400">2</div>
            <h2 className="text-xl font-bold">Marketing Feasibility Review</h2>
          </div>

          <SLABadge hours={48} days={2} />

          <FlowStep number="2.1" title="Marketing Opens RFQ" description="Marketing Team Lead sees new RFQ in their queue. AI analysis is already computed before they open it." icon={Users} color="purple">
            <AIFeatureCard items={[
              { label: "Feasibility Score", desc: "0-100 with risk factors and confidence level" },
              { label: "Priority Score", desc: "Based on client lifetime value, conversion rate, order history" },
              { label: "Similar Past Decisions", desc: "3 similar RFQs with outcomes (approved/rejected and why)" },
              { label: "SLA Breach Risk", desc: "Predicts if deadline will be missed based on queue depth" },
            ]} />
          </FlowStep>

          <FlowStep number="2.2" title="Marketing Decides" description="Reviewer examines AI recommendation and makes a feasibility decision. Every decision is logged with the AI recommendation that was shown." icon={Shield} color="purple">
            <DecisionBranch branches={[
              { label: "Approve (Feasible)", outcome: "→ QNPD Quotation. Smart Assignment suggests best engineer. 72hr SLA starts.", type: "positive" },
              { label: "Reject (Not Feasible)", outcome: "→ Rejected. Reason required. Client notified via email. Admin alerted.", type: "negative" },
              { label: "Request More Info", outcome: "→ Pending Client Input. AI drafts email. Sent to client via Gmail.", type: "warning" },
              { label: "On Hold", outcome: "→ SLA paused. Remaining time saved. Resumes when released.", type: "neutral" },
            ]} />
          </FlowStep>

          <div className="ml-16 sm:ml-18 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 mb-6">
            <p className="text-[11px] text-[#6b6b82] uppercase tracking-wider font-medium mb-2">SLA Reminders</p>
            <div className="space-y-1.5 text-xs text-[#a0a0b8]">
              <p><span className="text-amber-400 font-medium">24hr:</span> Telegram DM to assignee</p>
              <p><span className="text-red-400 font-medium">42hr:</span> Telegram DM + Marketing Group message</p>
              <p><span className="text-red-500 font-medium">48hr:</span> ESCALATION — Admin + Team Lead notified immediately</p>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 3 — QNPD QUOTATION
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/20 text-xs font-bold text-blue-400">3</div>
            <h2 className="text-xl font-bold">QNPD Quotation (Costing)</h2>
          </div>

          <SLABadge hours={72} days={3} />

          <FlowStep number="3.1" title="Engineer Opens RFQ" description="QNPD Engineer sees assigned RFQ in their quote queue. AI cost estimate and similar past quotes are ready before they start." icon={BarChart3} color="blue">
            <AIFeatureCard items={[
              { label: "AI Cost Estimate", desc: "Low / Mid / High range with 10-line breakdown" },
              { label: "Top 3 Similar Quotes", desc: "Past RFQs with cost, conversion outcome, and AI context note" },
              { label: "Material Rate", desc: "Auto-fetched from config table (e.g. EN8 @ Rs.85.50/kg)" },
              { label: "Part Complexity", desc: "Inferred from part name, material, and specifications" },
            ]} />
          </FlowStep>

          <FlowStep number="3.2" title="Engineer Creates Cost Sheet" description="10-line cost breakdown: material, machining, labour, tooling, heat treatment, surface treatment, testing, packaging, transport, overhead. Each submission creates a new version." icon={FileText} color="blue">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 mb-3">
              <p className="text-[11px] text-[#6b6b82] uppercase tracking-wider font-medium mb-2">Cost Sheet Fields</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {["Material", "Machining", "Labour", "Tooling", "Heat Treatment", "Surface Treatment", "Testing/QC", "Packaging", "Transport", "Overhead %"].map((f) => (
                  <span key={f} className="text-[10px] bg-blue-500/10 text-blue-300 px-2 py-1 rounded text-center">{f}</span>
                ))}
              </div>
            </div>
            <DecisionBranch branches={[
              { label: "Submit Quotation", outcome: "→ Admin Review. Cost versioned (V1→V2→V3). Anomaly check runs.", type: "positive" },
              { label: "Cost Anomaly (>25% deviation)", outcome: "Admin gets [AI FLAG]: deviation from AI estimate. Requires careful review.", type: "warning" },
            ]} />
          </FlowStep>

          <div className="ml-16 sm:ml-18 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 mb-6">
            <p className="text-[11px] text-[#6b6b82] uppercase tracking-wider font-medium mb-2">SLA Reminders</p>
            <div className="space-y-1.5 text-xs text-[#a0a0b8]">
              <p><span className="text-amber-400 font-medium">24hr (Day 1):</span> Telegram DM to engineer</p>
              <p><span className="text-red-400 font-medium">60hr (Day 2.5):</span> Telegram DM + QNPD Group</p>
              <p><span className="text-red-500 font-medium">72hr (Day 3):</span> ESCALATION — Admin + QNPD Lead notified</p>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 4 — ADMIN REVIEW
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-xs font-bold text-amber-400">4</div>
            <h2 className="text-xl font-bold">Admin Review & Approval</h2>
          </div>

          <SLABadge hours={24} days={1} />

          <FlowStep number="4.1" title="Admin Reviews Quotation" description="Full cost breakdown, AI comparison, client profile, and similar outcomes — all in one view." icon={Eye} color="amber">
            <AIFeatureCard items={[
              { label: "Cost Breakdown", desc: "All 10 line items from QNPD submission" },
              { label: "AI vs Actual", desc: "How engineer's quote compares to AI estimate" },
              { label: "Anomaly Flag", desc: "Highlighted if >25% deviation from AI range" },
              { label: "Client Profile", desc: "Lifetime value, conversion rate, past RFQ outcomes" },
            ]} />
          </FlowStep>

          <FlowStep number="4.2" title="Admin Decides" description="Admin makes the final call. Can approve, negotiate, request changes, or reject." icon={Shield} color="amber">
            <DecisionBranch branches={[
              { label: "Approve (Final)", outcome: "2 PDFs generated + emailed to client. Status → Completed.", type: "positive" },
              { label: "Send to Negotiation", outcome: "Quotation sent. Client negotiating price. Can revise or accept.", type: "warning" },
              { label: "Request Changes", outcome: "→ Back to QNPD with comments. 12hr revision SLA.", type: "neutral" },
              { label: "Reject", outcome: "Client notified. All teams alerted. Status → Rejected.", type: "negative" },
            ]} />
          </FlowStep>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 5 — NEGOTIATION
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-xs font-bold text-amber-400">5</div>
            <h2 className="text-xl font-bold">Negotiation (If Applicable)</h2>
          </div>

          <FlowStep number="5.1" title="Price Negotiation Cycle" description="After quotation is sent to client, they may negotiate price. Admin tracks this and can loop back for revised quotes." icon={Handshake} color="amber">
            <DecisionBranch branches={[
              { label: "Client Accepts Price", outcome: "→ Completed. Same as final approval.", type: "positive" },
              { label: "Send Back for Revised Quote", outcome: "→ Back to QNPD. Engineer creates new cost version.", type: "neutral" },
              { label: "Negotiation Failed", outcome: "→ Rejected. Client notified.", type: "negative" },
            ]} />
          </FlowStep>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 6 — PDF GENERATION
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-xs font-bold text-emerald-400">6</div>
            <h2 className="text-xl font-bold">Quotation Generated & Dispatched</h2>
          </div>

          <FlowStep number="6.1" title="Dual PDF Generation" description="On admin approval, the system generates TWO quotation PDFs automatically. No manual work." icon={FileText} color="emerald">
            <div className="grid gap-3 sm:grid-cols-2 mb-4">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/[0.04] p-4">
                <Send className="h-5 w-5 text-emerald-400 mb-2" />
                <h4 className="text-sm font-bold text-white mb-1">Client Copy</h4>
                <p className="text-[11px] text-[#a0a0b8]">Unit price, total, terms & conditions. NO cost breakdown. Emailed to client automatically via Gmail.</p>
              </div>
              <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/[0.04] p-4">
                <Lock className="h-5 w-5 text-indigo-400 mb-2" />
                <h4 className="text-sm font-bold text-white mb-1">Internal Copy</h4>
                <p className="text-[11px] text-[#a0a0b8]">Full breakdown: material, machining, tooling, overhead, margin. Stored securely. Never shared with client.</p>
              </div>
            </div>
          </FlowStep>

          <FlowStep number="6.2" title="Everyone Notified" description="All teams get Telegram notification. Client gets email with PDF. Cycle time logged. RFQ marked complete." icon={Bell} color="emerald">
            <div className="flex flex-wrap gap-2">
              {["Telegram: Ops Group [COMPLETED]", "Email: Client gets PDF attachment", "Timeline: Cycle time logged", "Dashboard: Stats updated"].map((n) => (
                <span key={n} className="text-[10px] bg-emerald-500/10 text-emerald-300 px-2.5 py-1 rounded-md">{n}</span>
              ))}
            </div>
          </FlowStep>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            STAGE 7 — FEEDBACK LOOP
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-8">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-purple-500/20 text-xs font-bold text-purple-400">7</div>
            <h2 className="text-xl font-bold">Post-Completion — Feedback Loop</h2>
          </div>

          <FlowStep number="7.1" title="Order Tracking" description="When client places an order, admin logs it. System links to originating RFQ and updates client metrics." icon={TrendingUp} color="purple">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-sm text-[#a0a0b8] space-y-1.5">
              <p>client.total_order_value updated</p>
              <p>client.conversion_rate recalculated</p>
              <p>AI estimate accuracy tracked (predicted vs actual cost)</p>
            </div>
          </FlowStep>

          <FlowStep number="7.2" title="Weekly AI Insights" description="Every Friday 6 PM IST, Claude generates a narrative report analyzing the week's patterns. Sent to Admin via Telegram." icon={Brain} color="purple">
            <div className="rounded-lg border border-purple-500/20 bg-purple-500/[0.04] p-3 text-[11px] text-[#a0a0b8] italic">
              &quot;Forged Steel jobs are quoting 12% above the conversion-optimal range — consider reducing margin % for this material category. Amit Patel&apos;s quotes have 94% on-time rate this month.&quot;
            </div>
          </FlowStep>

          <FlowStep number="7.3" title="Non-Convert Detection" description="If a client has 3 consecutive RFQs with no order logged, admin gets an AI flag. Client priority auto-reduced." icon={AlertTriangle} color="red" />
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            NOTIFICATION MATRIX
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-6">
            <Bell className="h-5 w-5 text-indigo-400" />
            <h2 className="text-xl font-bold">Notification System</h2>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-[#12121a] p-5">
            <div className="space-y-0.5">
              <NotifRow tag="[NEW RFQ]" recipient="Marketing Lead" channel="Telegram DM" urgency="normal" />
              <NotifRow tag="[ACTION REQUIRED]" recipient="Assignee" channel="Telegram DM" urgency="high" />
              <NotifRow tag="[REMINDER]" recipient="Assignee" channel="Telegram DM" urgency="normal" />
              <NotifRow tag="[URGENT]" recipient="Assignee + Group" channel="DM + Group" urgency="high" />
              <NotifRow tag="[ESCALATION]" recipient="Admin + Team Lead" channel="Telegram DM" urgency="critical" />
              <NotifRow tag="[AI FLAG]" recipient="Admin" channel="Telegram DM" urgency="high" />
              <NotifRow tag="[COMPLETED]" recipient="All Teams" channel="Ops Group" urgency="low" />
              <NotifRow tag="[CHANGES REQ]" recipient="QNPD Engineer" channel="Telegram DM" urgency="high" />
              <NotifRow tag="[WEEKLY DIGEST]" recipient="Admin" channel="Telegram DM" urgency="low" />
            </div>

            <div className="mt-4 rounded-lg bg-amber-500/[0.05] border border-amber-500/20 p-3">
              <p className="text-[11px] text-amber-300">
                <strong>DND Policy:</strong> 9 PM - 8 AM IST. [REMINDER] and [INFO] queued until morning. [URGENT], [ESCALATION], [ACTION REQUIRED], and [AI FLAG] bypass DND — delivered immediately.
              </p>
            </div>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            ROLE PERMISSIONS
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="h-5 w-5 text-indigo-400" />
            <h2 className="text-xl font-bold">Role Permissions</h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.06]">
            <table className="w-full min-w-[600px] text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                  <th className="px-3 py-3 text-left text-[10px] uppercase tracking-wider text-[#6b6b82]">Action</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-indigo-400">Super Admin</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-[#6b6b82]">Admin</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-[#6b6b82]">MKT Lead</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-[#6b6b82]">MKT Member</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-[#6b6b82]">QNPD</th>
                  <th className="px-2 py-3 text-center text-[10px] uppercase tracking-wider text-[#6b6b82]">Viewer</th>
                </tr>
              </thead>
              <tbody className="text-[#a0a0b8]">
                {[
                  { action: "View all RFQs", perms: [true, true, true, false, false, false] },
                  { action: "Create RFQ", perms: [true, true, true, true, false, false] },
                  { action: "Feasibility decision", perms: [true, true, true, true, false, false] },
                  { action: "Submit quotation", perms: [true, true, false, false, true, false] },
                  { action: "Approve final", perms: [true, true, false, false, false, false] },
                  { action: "Invite users", perms: [true, true, false, false, false, false] },
                  { action: "System settings", perms: [true, false, false, false, false, false] },
                  { action: "View reports", perms: [true, true, true, true, true, true] },
                ].map((row) => (
                  <tr key={row.action} className="border-b border-white/[0.04] hover:bg-white/[0.01]">
                    <td className="px-3 py-2.5 text-white font-medium">{row.action}</td>
                    {row.perms.map((p, i) => (
                      <td key={i} className="px-2 py-2.5 text-center"><Dot yes={p} /></td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            PASSWORD RESET
        ═══════════════════════════════════════════════════════════════ */}
        <section className="mb-16">
          <div className="flex items-center gap-3 mb-6">
            <KeyRound className="h-5 w-5 text-indigo-400" />
            <h2 className="text-xl font-bold">Password Reset Flow</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {[
              { label: "Enter Email", icon: Mail },
              { label: "Receive OTP", icon: Send },
              { label: "Enter 6-Digit Code", icon: KeyRound },
              { label: "Set New Password", icon: Lock },
              { label: "Login!", icon: CheckCircle2 },
            ].map((s, i) => (
              <React.Fragment key={s.label}>
                <div className="flex items-center gap-1.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                  <s.icon className="h-3.5 w-3.5 text-indigo-400" />
                  <span className="text-[#a0a0b8]">{s.label}</span>
                </div>
                {i < 4 && <ArrowRight className="h-3 w-3 text-[#3e3e50]" />}
              </React.Fragment>
            ))}
          </div>

          <div className="mt-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] text-[#6b6b82] space-y-1">
            <p>OTP sent via Gmail SMTP — zero cost, no third-party service</p>
            <p>6-digit code expires in 10 minutes. Rate limited: 60 seconds between sends.</p>
            <p>Codes are one-time use. Email enumeration prevented (always shows success).</p>
          </div>
        </section>

        {/* ═══════════════════════════════════════════════════════════════
            CTA
        ═══════════════════════════════════════════════════════════════ */}
        <section className="text-center">
          <div className="rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/[0.06] to-transparent p-12">
            <h2 className="text-2xl font-bold">Ready to See It in Action?</h2>
            <p className="mt-3 text-sm text-[#a0a0b8]">Sign in and start managing RFQs with AI-powered automation.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/login" className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3 text-sm font-semibold hover:bg-indigo-400 hover:shadow-[0_0_30px_rgba(99,102,241,0.3)] transition-all">
                Sign In <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/features" className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-6 py-3 text-sm font-medium text-[#a0a0b8] hover:border-white/20 hover:text-white transition-all">
                See Features
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] py-8">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-indigo-500 text-[10px] font-bold">N</div>
            <span className="text-sm font-semibold">Nicast RFQ-CRM</span>
          </div>
          <p className="text-xs text-[#6b6b82]">Built by Aarambh Labs. Powered by AI. Zero vendor lock-in.</p>
        </div>
      </footer>
    </div>
  );
}
