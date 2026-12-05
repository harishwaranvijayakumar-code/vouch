import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Command,
  Cpu,
  FileCheck2,
  Layers,
  Lock,
  ScanSearch,
  Sparkles,
} from "lucide-react";
import { HeroGroundingDuel } from "@/components/HeroGroundingDuel";

export default function HomePage() {
  return (
    <div>
      {/* Band 1: Pitch-Black Hero with Dotted Technical Grid (Saffron + Tally Fusion) */}
      <section className="dark-dot-grid border-b border-white/10">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-zinc-300">
              <span className="h-2 w-2 rounded-full bg-[#2B85C9]" />
              The deterministic grounding plane for RAG workflows
            </div>

            <h1 className="font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-6xl">
              Truth in
              <br />
              every claim.
              <br />
              <span className="text-[#2B85C9]">Zero drift.</span>
            </h1>

            <p className="max-w-lg text-base leading-relaxed text-zinc-400 sm:text-lg">
              Even with retrieved context, LLMs inject fabricated numbers and
              unsupported entities. <strong className="text-white">Vouch</strong>{" "}
              splits answers into atomic claims, verifies exact numeric and
              lexical entailment against retrieved chunks, and quarantines
              unverified statements in real time.
            </p>

            {/* Saffron crisp white primary button + dark secondary button */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/control-room"
                className="tactile-press inline-flex items-center gap-2 rounded-md bg-white px-5 py-3 text-xs font-bold text-zinc-950 hover:bg-zinc-100"
              >
                Explore Control Deck
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#execution"
                className="tactile-press inline-flex items-center gap-2 rounded-md border border-white/15 bg-[#161618] px-5 py-3 text-xs font-semibold text-white hover:border-white/30"
              >
                Inspect Protocol
              </a>
            </div>

            <p className="font-mono-tabular text-[11px] text-zinc-500">
              Atomic span entailment · Numeric &amp; entity guard · Lua circuit-breaker
            </p>

            {/* Tally 3 Metric Tiles in Dark Anodized Charcoal */}
            <div className="grid grid-cols-3 gap-3 pt-2">
              <div className="surface-dark-card p-3.5">
                <div className="font-mono-tabular text-xl font-extrabold text-[#2B85C9]">
                  0% LEAK
                </div>
                <div className="mt-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  UNDER STRICT QUARANTINE
                </div>
              </div>
              <div className="surface-dark-card p-3.5">
                <div className="font-mono-tabular text-xl font-extrabold text-white">
                  O(1) LUA
                </div>
                <div className="mt-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  ATOMIC AUDIT &amp; BREAKER
                </div>
              </div>
              <div className="surface-dark-card p-3.5">
                <div className="font-mono-tabular text-xl font-extrabold text-[#7BBAD5]">
                  NEST + EXP
                </div>
                <div className="mt-0.5 font-mono-tabular text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  CONTROL &amp; WIRE PLANE
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroGroundingDuel />
          </div>
        </div>
      </section>

      {/* Band 2: Warm Alabaster White Section ("From raw generation to verified truth.") */}
      <section
        id="execution"
        className="light-dot-grid border-b border-zinc-200 py-16 text-zinc-950 sm:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-zinc-950 sm:text-4xl">
              From raw generation to verified truth.
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-600">
              A deterministic verification pipeline from atomic sentence
              decomposition to source-span attribution.
            </p>
          </div>

          {/* 3 Dark Charcoal Display Panels with Centered Lime Icon Badges (Screenshot 4) */}
          <div className="mt-10 grid grid-cols-1 gap-7 md:grid-cols-3">
            <div>
              <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl bg-[#161618] shadow-md">
                <div className="h-36 w-36 rounded-full border border-white/[0.06]" />
                <div className="absolute h-24 w-24 rounded-full border border-white/[0.08]" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#00223E] border border-[#2B85C9]/60 text-white">
                  <Sparkles className="h-5 w-5" />
                </div>
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-zinc-950">
                01. Decompose atomic claims
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                Split multi-sentence model answers into independent assertions
                and extract exact numeric values, percentages, and identifiers.
              </p>
            </div>

            <div>
              <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl bg-[#161618] shadow-md">
                <div className="h-36 w-36 rounded-full border border-white/[0.06]" />
                <div className="absolute h-24 w-24 rounded-full border border-white/[0.08]" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#00223E] border border-[#2B85C9]/60 text-white">
                  <Command className="h-5 w-5" />
                </div>
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-zinc-950">
                02. Entail spans &amp; numbers
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                Verify every number, acronym, and lexical token against retrieved
                chunks—rejecting subtle SLA or quota fabrications immediately.
              </p>
            </div>

            <div>
              <div className="relative flex h-52 items-center justify-center overflow-hidden rounded-xl bg-[#161618] shadow-md">
                <div className="h-36 w-36 rounded-full border border-white/[0.06]" />
                <div className="absolute h-24 w-24 rounded-full border border-white/[0.08]" />
                <div className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#00223E] border border-[#2B85C9]/60 text-white">
                  <Check className="h-5 w-5" />
                </div>
              </div>
              <h3 className="mt-5 font-display text-base font-bold text-zinc-950">
                03. Quarantine &amp; audit
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                Strip ungrounded sentences before delivery and update atomic
                Redis Lua counters to trip pipeline circuit-breakers on drift.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Band 3: Pitch-Black 6-Card Capability Grid (Screenshot 3) */}
      <section id="invariants" className="bg-black py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <h2 className="max-w-xl font-display text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">
              Everything RAG needs to verify. Everything you need to stay in control.
            </h2>
            <p className="max-w-sm text-sm leading-relaxed text-zinc-400">
              From the first retrieved chunk to the final quarantined response,
              Vouch keeps deterministic verification under one roof.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <ScanSearch className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Atomic claim splitter
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Isolate individual factual statements so a single hallucinated
                  clause never taints verified citations in the same answer.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                Inspect claim splitter <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <Lock className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Numeric &amp; entity guard
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Catch subtle swaps like 99.95% → 99.99% or 30 days → 90 days
                  deterministically without invoking a second slow LLM judge.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                Test numeric guard <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <Cpu className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Redis Lua grounding gate
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Track cumulative grounding rates and consecutive hallucinated
                  turns atomically inside a single Redis EVAL round-trip.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                View breaker state <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <Layers className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Partial &amp; strict quarantine
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Switch dynamically between stripping unverified claims,
                  annotating inline warnings, or blocking degraded pipelines.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                Switch enforcement mode <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Span-level evidence audit
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Inspect exact chunk IDs, confidence ratios, and matched
                  source sentences for every claim evaluated on the wire.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                Open audit ledger <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="surface-dark-card flex flex-col justify-between p-6">
              <div>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#B5F267]/25 bg-[#2B85C9]/10 text-[#2B85C9]">
                  <Command className="h-4 w-4" />
                </div>
                <h3 className="mt-5 font-display text-base font-bold text-white">
                  Nest.js + Express.js dual plane
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                  Isolate control-plane policy thresholds from sub-millisecond
                  Express verification routes and 250 ms SSE telemetry.
                </p>
              </div>
              <Link
                href="/control-room"
                className="mt-6 inline-flex items-center gap-1 border-b border-white/30 pb-0.5 text-xs font-semibold text-white w-fit hover:border-[#B5F267] hover:text-[#2B85C9]"
              >
                Launch Control Deck <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}