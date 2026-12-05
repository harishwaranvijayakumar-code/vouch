"use client";

import type { EnforcementMode } from "@/types/telemetry";

interface CircuitSchematicDeckProps {
  enforcementMode: EnforcementMode;
  hallucinationInjectionPct: number;
  breakerEnabled: boolean;
  breakerTripped: boolean;
  minOverlapRatio: number;
  onCycleMode: () => void;
  onCycleFaultRate: () => void;
  onToggleBreaker: () => void;
}

export function CircuitSchematicDeck({
  enforcementMode,
  hallucinationInjectionPct,
  breakerEnabled,
  breakerTripped,
  minOverlapRatio,
  onCycleMode,
  onCycleFaultRate,
  onToggleBreaker,
}: CircuitSchematicDeckProps) {
  const isStrict = enforcementMode === "STRICT_QUARANTINE";

  return (
    <section className="surface-dark-card p-6">
      <div className="flex flex-wrap items-center gap-3 border-b border-white/10 pb-4">
        <span className="rounded bg-[#00223E] border border-[#2B85C9]/60 px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-white">
          02 // CIRCUIT SCHEMATIC
        </span>
        <h2 className="font-display text-lg font-bold text-white">
          Claim Splitter, Span Entailment Gate &amp; Quarantine Topology
        </h2>
      </div>

      {/* Tally SW1 / SW2 / SW3 Mechanical Switchboard */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={onCycleMode}
          className="tactile-press rounded border border-white/20 bg-black px-3 py-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:border-white/40"
        >
          SW1 // ENFORCEMENT:{" "}
          <span
            className={
              enforcementMode === "STRICT_QUARANTINE"
                ? "text-[#499CD1]"
                : enforcementMode === "ANNOTATE_ONLY"
                ? "text-amber-400"
                : "text-rose-400"
            }
          >
            {enforcementMode}
          </span>
        </button>

        <button
          type="button"
          onClick={onCycleFaultRate}
          className="tactile-press rounded border border-white/20 bg-black px-3 py-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:border-white/40"
        >
          SW2 // HALLUCINATION RATE:{" "}
          <span className="text-amber-400">{hallucinationInjectionPct}%</span>
        </button>

        <button
          type="button"
          onClick={onToggleBreaker}
          className="tactile-press rounded border border-white/20 bg-black px-3 py-1.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:border-white/40"
        >
          SW3 // LUA BREAKER:{" "}
          <span
            className={
              breakerTripped
                ? "text-rose-400"
                : breakerEnabled
                ? "text-[#499CD1]"
                : "text-zinc-400"
            }
          >
            {breakerTripped
              ? "TRIPPED"
              : breakerEnabled
              ? "ARMED"
              : "DISABLED"}
          </span>
        </button>
      </div>

      {/* Pipeline Schematic */}
      <div className="mt-4 overflow-x-auto rounded-lg border border-white/10 bg-black p-4">
        <svg
          viewBox="0 0 820 170"
          className="min-w-[680px] w-full"
          role="img"
          aria-label="RAG Verification and Claim Quarantine Topology"
        >
          {/* Quarantine Bypass Arc */}
          <path
            d="M 415 44 Q 560 4 695 48"
            fill="none"
            stroke={isStrict ? "#F59E0B" : "rgba(255,255,255,0.18)"}
            strokeWidth="1.8"
            strokeDasharray="5 4"
          />
          <text
            x="555"
            y="16"
            textAnchor="middle"
            className="fill-amber-400 font-mono-tabular text-[10px] font-bold uppercase tracking-wider"
          >
            QUARANTINE STRIP (FABRICATED NUMBERS / UNSUPPORTED ENTITIES)
          </text>

          {/* Node 1: RAG Candidate Generator */}
          <rect
            x="24"
            y="50"
            width="184"
            height="84"
            rx="6"
            fill="#121214"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="1.5"
          />
          <text
            x="116"
            y="74"
            textAnchor="middle"
            className="fill-zinc-400 font-mono-tabular text-[10px] font-bold uppercase"
          >
            RAG GENERATOR
          </text>
          <text
            x="116"
            y="98"
            textAnchor="middle"
            className="fill-white font-mono-tabular text-[15px] font-extrabold"
          >
            CANDIDATE + CHUNKS
          </text>
          <text
            x="116"
            y="118"
            textAnchor="middle"
            className="fill-zinc-500 font-mono-tabular text-[9px] uppercase"
          >
            FAULT RATE: {hallucinationInjectionPct}%
          </text>

          <line
            x1="208"
            y1="92"
            x2="310"
            y2="92"
            stroke="#FFFFFF"
            strokeWidth="1.8"
          />

          {/* Node 2: Atomic Verifier + Redis Lua Gate */}
          <rect
            x="310"
            y="50"
            width="196"
            height="84"
            rx="6"
            fill="#161618"
            stroke="#2B85C9"
            strokeWidth="1.8"
          />
          <text
            x="408"
            y="74"
            textAnchor="middle"
            className="fill-[#7BBAD5] font-mono-tabular text-[10px] font-bold uppercase"
          >
            ENTAILMENT + LUA GATE
          </text>
          <text
            x="408"
            y="98"
            textAnchor="middle"
            className="fill-white font-mono-tabular text-[13px] font-bold"
          >
            OVERLAP &gt;= {Math.round(minOverlapRatio * 100)}%
          </text>
          <text
            x="408"
            y="118"
            textAnchor="middle"
            className="fill-zinc-400 font-mono-tabular text-[9px] uppercase"
          >
            EXACT NUMERIC &amp; ACRONYM CHECK
          </text>

          <line
            x1="506"
            y1="92"
            x2="604"
            y2="92"
            stroke={isStrict ? "#2B85C9" : "#F43F5E"}
            strokeWidth="2"
          />

          {/* Node 3: Verified Caller Output */}
          <rect
            x="604"
            y="50"
            width="192"
            height="84"
            rx="6"
            fill="#121214"
            stroke={isStrict ? "#2B85C9" : "#F43F5E"}
            strokeWidth="1.8"
          />
          <text
            x="700"
            y="74"
            textAnchor="middle"
            className="fill-[#7BBAD5] font-mono-tabular text-[10px] font-bold uppercase"
          >
            CALLER PAYLOAD
          </text>
          <text
            x="700"
            y="98"
            textAnchor="middle"
            className="fill-white font-mono-tabular text-[15px] font-extrabold"
          >
            {enforcementMode === "BYPASS" ? "UNVERIFIED" : "SPAN-VERIFIED"}
          </text>
          <text
            x="700"
            y="118"
            textAnchor="middle"
            className="fill-zinc-400 font-mono-tabular text-[9px] uppercase"
          >
            {enforcementMode}
          </text>
        </svg>
      </div>
    </section>
  );
}