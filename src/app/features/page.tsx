"use client";

import * as React from "react";
import Link from "next/link";
import {
  Brain,
  Mail,
  Shield,
  Clock,
  FileText,
  BarChart3,
  Users,
  Zap,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Sparkles,
  Search,
  TrendingUp,
  IndianRupee,
  Minus,
} from "lucide-react";

/* ── Data ──────────────────────────────────────────────────────────────── */

const HERO_STATS = [
  { value: "< 60s", label: "Email to Structured Data" },
  { value: "10", label: "AI Modules Built-In" },
  { value: "0", label: "Manual Data Entry" },
  { value: "100%", label: "Audit Trail Coverage" },
] as const;

const PAIN_POINTS = [
  {
    before: "RFQ emails sit in inbox for hours",
    after: "AI parses email in < 60 seconds, zero human entry",
    icon: Mail,
  },
  {
    before: "Data copied to Excel manually (15-20 min/RFQ)",
    after: "All fields auto-extracted by Claude AI",
    icon: FileText,
  },
  {
    before: "No visibility into pipeline status",
    after: "Real-time dashboard with every RFQ tracked",
    icon: BarChart3,
  },
  {
    before: "Deadlines missed, no escalation",
    after: "SLA timers with Telegram alerts + auto-escalation",
    icon: Clock,
  },
  {
    before: "New employees guess feasibility",
    after: "AI feasibility score (0-100) with reasoning",
    icon: Brain,
  },
  {
    before: "Same client resubmits, nobody notices",
    after: "Semantic duplicate detection catches it instantly",
    icon: Search,
  },
] as const;

const AI_MODULES = [
  {
    name: "Email Parser",
    desc: "Reads raw emails and extracts part names, materials, tolerances, volumes — including scanned PDFs via vision",
    tag: "Claude AI",
  },
  {
    name: "Auto-Reply Drafter",
    desc: "Generates professional missing-info request emails personalized to each client",
    tag: "Claude AI",
  },
  {
    name: "Duplicate Detector",
    desc: "Semantic similarity via pgvector embeddings — not just text match, but meaning match",
    tag: "OpenAI Embeddings",
  },
  {
    name: "Feasibility Predictor",
    desc: "Scores 0-100 with risk factors, historical comparisons, and confidence levels",
    tag: "Claude + RAG",
  },
  {
    name: "Priority Scorer",
    desc: "Weighted formula: client lifetime value, conversion rate, order history, recency",
    tag: "Rule Engine",
  },
  {
    name: "Smart Assignment",
    desc: "Recommends best team member based on workload, expertise, and on-time rate",
    tag: "Claude + DB",
  },
  {
    name: "SLA Breach Predictor",
    desc: "Risk scores for deadline breach based on assignee queue depth and history",
    tag: "Rule Engine",
  },
  {
    name: "Cost Estimator",
    desc: "10-line cost breakdown: material, machining, tooling, overhead, heat treatment, testing",
    tag: "Claude AI",
  },
  {
    name: "Similar RFQ Recommender",
    desc: "Top 3 past quotes with cost, conversion outcome, and AI-generated context notes",
    tag: "pgvector + Claude",
  },
  {
    name: "Feedback Loop",
    desc: "Tracks win rates, estimate accuracy, and feeds learnings back into every future prediction",
    tag: "Analytics",
  },
] as const;

interface CompRow {
  readonly feature: string;
  readonly nicast: "yes" | "no" | "partial" | string;
  readonly salesforce: "yes" | "no" | "partial" | "addon" | string;
  readonly hubspot: "yes" | "no" | "partial" | string;
  readonly zoho: "yes" | "no" | "partial" | string;
}

const COMPARISON: readonly CompRow[] = [
  { feature: "Built for Manufacturing RFQs", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "AI Email Parsing (parts, specs, materials)", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "AI Feasibility Scoring", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "AI Cost Estimation (10-line breakdown)", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Semantic Duplicate Detection (embeddings)", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "SLA with Business Hours + Holidays", nicast: "yes", salesforce: "addon", hubspot: "no", zoho: "partial" },
  { feature: "Auto PDF Quotation Generation", nicast: "yes", salesforce: "addon", hubspot: "no", zoho: "partial" },
  { feature: "Material Rate Database", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Similar Past Quotes for Engineers", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Telegram Notifications + DND", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Feedback Loop (learns from outcomes)", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Full Source Code Ownership", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
  { feature: "Role-Based Access (6 roles)", nicast: "yes", salesforce: "yes", hubspot: "yes", zoho: "yes" },
  { feature: "Immutable Audit Trail", nicast: "yes", salesforce: "partial", hubspot: "partial", zoho: "partial" },
  { feature: "Self-Hosted / No Vendor Lock-in", nicast: "yes", salesforce: "no", hubspot: "no", zoho: "no" },
] as const;

const PRICING = [
  { users: "5 users", nicast: "~7,000", salesforce: "62,500", hubspot: "37,500", zoho: "17,500" },
  { users: "10 users", nicast: "~12,000", salesforce: "1,25,000", hubspot: "37,500", zoho: "35,000" },
  { users: "20 users", nicast: "~18,000", salesforce: "2,50,000", hubspot: "75,000", zoho: "70,000" },
] as const;

/* ── Components ────────────────────────────────────────────────────────── */

function CompIcon({ value }: { readonly value: string }) {
  if (value === "yes") return <CheckCircle2 className="h-4.5 w-4.5 text-emerald-400" />;
  if (value === "no") return <XCircle className="h-4.5 w-4.5 text-red-400/60" />;
  if (value === "partial") return <Minus className="h-4.5 w-4.5 text-amber-400" />;
  if (value === "addon") return <span className="text-[10px] font-medium text-amber-400 bg-amber-400/10 px-1.5 py-0.5 rounded">$$$</span>;
  return <span className="text-xs text-[var(--secondary)]">{value}</span>;
}

function GlowCard({
  children,
  className = "",
  glow = false,
}: {
  readonly children: React.ReactNode;
  readonly className?: string;
  readonly glow?: boolean;
}) {
  return (
    <div
      className={`
        relative rounded-2xl border border-white/[0.06] bg-[#12121a] p-6
        transition-all duration-300 hover:border-white/[0.12] hover:shadow-lg
        ${glow ? "shadow-[0_0_40px_rgba(99,102,241,0.08)]" : ""}
        ${className}
      `}
    >
      {children}
    </div>
  );
}

/* ── Page ──────────────────────────────────────────────────────────────── */

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0f] text-white antialiased">
      {/* ─── Nav ─────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 z-50 w-full border-b border-white/[0.06] bg-[#0a0a0f]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-sm font-bold">
              N
            </div>
            <span className="text-lg font-bold tracking-tight">Nicast</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-medium transition-all hover:bg-indigo-400 hover:shadow-[0_0_20px_rgba(99,102,241,0.3)]"
            >
              Sign In
            </Link>
          </div>
        </div>
      </nav>

      {/* ─── Hero ────────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-32 pb-20">
        {/* Background glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[600px] w-[800px] rounded-full bg-indigo-500/[0.07] blur-[120px] pointer-events-none" />
        <div className="absolute top-40 right-0 h-[400px] w-[400px] rounded-full bg-purple-500/[0.05] blur-[100px] pointer-events-none" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl text-center">
            {/* Badge */}
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/[0.08] px-4 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              <span className="text-xs font-medium text-indigo-300">AI-Native Manufacturing CRM</span>
            </div>

            <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              From Email to Quotation.
              <br />
              <span className="bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
                Fully Automated.
              </span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-[#a0a0b8]">
              Nicast RFQ-CRM replaces Excel sheets, email threads, and WhatsApp forwards
              with an intelligent pipeline that parses, scores, quotes, and dispatches —
              so your team focuses on decisions, not data entry.
            </p>

            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-6 py-3 text-sm font-semibold transition-all hover:bg-indigo-400 hover:shadow-[0_0_30px_rgba(99,102,241,0.3)]"
              >
                Get Started <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#comparison"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 px-6 py-3 text-sm font-medium text-[#a0a0b8] transition-all hover:border-white/20 hover:text-white"
              >
                See Comparison
              </a>
            </div>
          </div>

          {/* Stats */}
          <div className="mx-auto mt-20 grid max-w-3xl grid-cols-2 gap-4 sm:grid-cols-4">
            {HERO_STATS.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4 text-center"
              >
                <div className="text-2xl font-bold text-indigo-400 sm:text-3xl">{stat.value}</div>
                <div className="mt-1 text-[11px] font-medium uppercase tracking-wider text-[#6b6b82]">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Before/After ────────────────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl">
              The Problem We <span className="text-red-400">Eliminate</span>
            </h2>
            <p className="mt-4 text-[#a0a0b8]">
              Every row is a real pain point from manufacturing RFQ teams. Every solution is built into the platform.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PAIN_POINTS.map((item) => (
              <GlowCard key={item.before}>
                <item.icon className="h-8 w-8 text-indigo-400 mb-4" />
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400/70" />
                    <p className="text-sm text-red-300/80 line-through decoration-red-400/30">{item.before}</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <p className="text-sm text-emerald-300">{item.after}</p>
                  </div>
                </div>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* ─── AI Modules ──────────────────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-indigo-500/20 bg-indigo-500/[0.08] px-4 py-1.5">
              <Brain className="h-3.5 w-3.5 text-indigo-400" />
              <span className="text-xs font-medium text-indigo-300">10 AI Modules</span>
            </div>
            <h2 className="text-3xl font-bold sm:text-4xl">
              Intelligence at <span className="text-indigo-400">Every Step</span>
            </h2>
            <p className="mt-4 text-[#a0a0b8]">
              Every human decision is preceded by an AI recommendation.
              Every deadline is enforced by the system, not a person.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {AI_MODULES.map((mod, i) => (
              <GlowCard key={mod.name} className="p-4" glow={i < 4}>
                <div className="mb-2 inline-flex items-center rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-300">
                  {mod.tag}
                </div>
                <h3 className="text-sm font-semibold text-white mb-1">{mod.name}</h3>
                <p className="text-[11px] leading-relaxed text-[#6b6b82]">{mod.desc}</p>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Workflow ────────────────────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl">
              End-to-End <span className="text-indigo-400">Pipeline</span>
            </h2>
            <p className="mt-4 text-[#a0a0b8]">
              From email arrival to quotation dispatch — fully tracked, SLA-enforced, AI-assisted.
            </p>
          </div>

          <div className="relative mx-auto max-w-5xl">
            {/* Connection line */}
            <div className="absolute left-1/2 top-0 h-full w-px bg-gradient-to-b from-indigo-500/40 via-purple-500/40 to-emerald-500/40 hidden lg:block" />

            {[
              { step: "01", title: "Email Arrives", desc: "Gmail webhook detects new RFQ email in real-time", icon: Mail, color: "indigo" },
              { step: "02", title: "AI Parses Everything", desc: "Claude extracts client, parts, specs, materials — even from scanned PDFs", icon: Brain, color: "indigo" },
              { step: "03", title: "Marketing Reviews", desc: "48hr SLA. AI shows feasibility score, priority, similar past decisions", icon: Users, color: "purple" },
              { step: "04", title: "Engineer Quotes", desc: "24hr SLA. AI cost estimate + top 3 similar past quotes for reference", icon: FileText, color: "purple" },
              { step: "05", title: "Admin Approves", desc: "24hr SLA. Cost anomaly detection, full breakdown review, one-click approve", icon: Shield, color: "pink" },
              { step: "06", title: "PDF Dispatched", desc: "Branded quotation PDF auto-generated and emailed to client", icon: Zap, color: "emerald" },
            ].map((item, i) => (
              <div
                key={item.step}
                className={`relative flex items-center gap-6 py-6 ${i % 2 === 0 ? "lg:flex-row" : "lg:flex-row-reverse"} flex-col lg:text-left text-center`}
              >
                <div className={`flex-1 ${i % 2 === 0 ? "lg:text-right" : "lg:text-left"}`}>
                  <div className="text-xs font-bold text-indigo-400 tracking-widest mb-1">STEP {item.step}</div>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="mt-1 text-sm text-[#a0a0b8]">{item.desc}</p>
                </div>
                <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/10 border border-indigo-500/20">
                  <item.icon className="h-6 w-6 text-indigo-400" />
                </div>
                <div className="flex-1 hidden lg:block" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Comparison Table ────────────────────────────────────────── */}
      <section id="comparison" className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl">
              Why Not Just Use <span className="text-[#6b6b82] line-through decoration-red-400/40">Salesforce</span>?
            </h2>
            <p className="mt-4 text-[#a0a0b8]">
              Generic CRMs weren&apos;t built for manufacturing quotation workflows.
              Here&apos;s what you&apos;d be missing.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.06]">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="px-4 py-4 text-left text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Feature</th>
                  <th className="px-4 py-4 text-center text-xs font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/[0.05]">
                    <div className="flex items-center justify-center gap-1.5">
                      <div className="h-5 w-5 rounded bg-indigo-500 flex items-center justify-center text-[10px] font-bold text-white">N</div>
                      Nicast
                    </div>
                  </th>
                  <th className="px-4 py-4 text-center text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Salesforce</th>
                  <th className="px-4 py-4 text-center text-xs font-medium uppercase tracking-wider text-[#6b6b82]">HubSpot</th>
                  <th className="px-4 py-4 text-center text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Zoho</th>
                </tr>
              </thead>
              <tbody>
                {COMPARISON.map((row, i) => (
                  <tr
                    key={row.feature}
                    className={`border-b border-white/[0.04] transition-colors hover:bg-white/[0.02] ${i % 2 === 0 ? "" : "bg-white/[0.01]"}`}
                  >
                    <td className="px-4 py-3 text-sm text-[#a0a0b8]">{row.feature}</td>
                    <td className="px-4 py-3 text-center bg-indigo-500/[0.03]"><CompIcon value={row.nicast} /></td>
                    <td className="px-4 py-3 text-center"><CompIcon value={row.salesforce} /></td>
                    <td className="px-4 py-3 text-center"><CompIcon value={row.hubspot} /></td>
                    <td className="px-4 py-3 text-center"><CompIcon value={row.zoho} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* ─── Pricing ─────────────────────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/[0.08] px-4 py-1.5">
              <IndianRupee className="h-3.5 w-3.5 text-emerald-400" />
              <span className="text-xs font-medium text-emerald-300">Save 10-15 Lakhs/Year</span>
            </div>
            <h2 className="text-3xl font-bold sm:text-4xl">
              Monthly Cost <span className="text-emerald-400">Comparison</span>
            </h2>
            <p className="mt-4 text-[#a0a0b8]">
              Pay only for AI API usage. No per-seat licensing. No vendor lock-in.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/[0.06]">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b border-white/[0.06]">
                  <th className="px-5 py-4 text-left text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Team Size</th>
                  <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wider text-indigo-400 bg-indigo-500/[0.05]">Nicast CRM</th>
                  <th className="px-5 py-4 text-right text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Salesforce</th>
                  <th className="px-5 py-4 text-right text-xs font-medium uppercase tracking-wider text-[#6b6b82]">HubSpot</th>
                  <th className="px-5 py-4 text-right text-xs font-medium uppercase tracking-wider text-[#6b6b82]">Zoho</th>
                </tr>
              </thead>
              <tbody>
                {PRICING.map((row, i) => (
                  <tr
                    key={row.users}
                    className={`border-b border-white/[0.04] ${i % 2 === 0 ? "" : "bg-white/[0.01]"}`}
                  >
                    <td className="px-5 py-3.5 text-sm font-medium text-white">{row.users}</td>
                    <td className="px-5 py-3.5 text-right text-sm font-bold text-emerald-400 bg-indigo-500/[0.03]">{row.nicast}</td>
                    <td className="px-5 py-3.5 text-right text-sm text-red-400/80">{row.salesforce}</td>
                    <td className="px-5 py-3.5 text-right text-sm text-[#a0a0b8]">{row.hubspot}</td>
                    <td className="px-5 py-3.5 text-right text-sm text-[#a0a0b8]">{row.zoho}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-white/[0.02]">
                  <td className="px-5 py-3 text-xs text-[#6b6b82]" colSpan={5}>
                    All prices in INR/month. Nicast cost = Vercel hosting (free) + AI API usage only. No per-seat fees.
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* ─── Unique Differentiators ──────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-16">
            <h2 className="text-3xl font-bold sm:text-4xl">
              5 Things <span className="text-indigo-400">No Generic CRM</span> Does
            </h2>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            {[
              {
                num: "01",
                title: "AI Reads Your Emails",
                desc: "Extracts part names, material grades, tolerances, volumes from raw email text — including scanned PDFs via computer vision.",
                icon: Mail,
              },
              {
                num: "02",
                title: "AI Predicts Feasibility",
                desc: "Before a human opens the RFQ, the system scores manufacturing feasibility 0-100 based on material, volume, and historical data.",
                icon: Brain,
              },
              {
                num: "03",
                title: "AI Estimates Cost",
                desc: "10-line cost breakdown with material, machining, tooling — based on your rate table + similar past quotes. Anomaly detection flags deviations.",
                icon: TrendingUp,
              },
              {
                num: "04",
                title: "Semantic Dedup",
                desc: "pgvector embeddings compare the meaning of RFQs. Same part, different wording? Caught. Similar part, different client? Flagged.",
                icon: Search,
              },
              {
                num: "05",
                title: "System Learns",
                desc: "Every completed RFQ feeds back: Did the quote convert? Was the AI estimate accurate? The system gets smarter with every decision.",
                icon: Sparkles,
              },
            ].map((item) => (
              <GlowCard key={item.num} glow>
                <div className="text-3xl font-black text-indigo-500/20 mb-3">{item.num}</div>
                <item.icon className="h-6 w-6 text-indigo-400 mb-3" />
                <h3 className="text-base font-bold mb-2">{item.title}</h3>
                <p className="text-xs leading-relaxed text-[#6b6b82]">{item.desc}</p>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Tech Stack ──────────────────────────────────────────────── */}
      <section className="py-20 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h2 className="text-3xl font-bold sm:text-4xl">
              Built With <span className="text-indigo-400">Modern Stack</span>
            </h2>
          </div>

          <div className="mx-auto grid max-w-4xl grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: "Next.js 14", desc: "App Router" },
              { name: "TypeScript", desc: "Strict Mode" },
              { name: "Neon Postgres", desc: "Serverless DB" },
              { name: "Drizzle ORM", desc: "Type-Safe" },
              { name: "pgvector", desc: "Embeddings" },
              { name: "Claude AI", desc: "Anthropic" },
              { name: "OpenAI", desc: "Embeddings" },
              { name: "Telegram", desc: "Notifications" },
              { name: "Gmail SMTP", desc: "Zero Cost" },
              { name: "Vercel", desc: "Edge Deploy" },
              { name: "Tailwind", desc: "Dark Theme" },
              { name: "React PDF", desc: "Quotations" },
            ].map((tech) => (
              <div
                key={tech.name}
                className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-center transition-colors hover:border-indigo-500/20"
              >
                <div className="text-xs font-semibold text-white">{tech.name}</div>
                <div className="text-[10px] text-[#6b6b82]">{tech.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── CTA ─────────────────────────────────────────────────────── */}
      <section className="py-24 border-t border-white/[0.04]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-indigo-500/[0.08] via-purple-500/[0.05] to-transparent p-12 text-center">
            <div className="absolute -top-20 -right-20 h-60 w-60 rounded-full bg-indigo-500/10 blur-[80px]" />
            <div className="absolute -bottom-20 -left-20 h-60 w-60 rounded-full bg-purple-500/10 blur-[80px]" />

            <div className="relative">
              <h2 className="text-3xl font-bold sm:text-4xl">
                Ready to Automate Your RFQ Pipeline?
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-[#a0a0b8]">
                Stop losing RFQs to Excel chaos. Start converting faster with AI-powered automation.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-4 sm:flex-row">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-8 py-3.5 text-sm font-semibold transition-all hover:bg-indigo-400 hover:shadow-[0_0_30px_rgba(99,102,241,0.3)]"
                >
                  Get Started Now <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Footer ──────────────────────────────────────────────────── */}
      <footer className="border-t border-white/[0.06] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-2.5">
              <div className="flex h-6 w-6 items-center justify-center rounded bg-indigo-500 text-[10px] font-bold">N</div>
              <span className="text-sm font-semibold">Nicast RFQ-CRM</span>
            </div>
            <p className="text-xs text-[#6b6b82]">
              Built by Aarambh Labs. Powered by AI. Zero vendor lock-in.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
