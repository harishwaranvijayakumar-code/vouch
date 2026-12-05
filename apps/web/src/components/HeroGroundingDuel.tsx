"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Play } from "lucide-react";

export function HeroGroundingDuel() {
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"IDLE" | "BYPASS" | "STRICT">("IDLE");
  const [claimsEvaluated, setClaimsEvaluated] = useState(0);
  const [groundedDelivered, setGroundedDelivered] = useState(0);
  const [quarantinedBlocked, setQuarantinedBlocked] = useState(0);
  const [unverifiedLeaked, setUnverifiedLeaked] = useState(0);
  const [readout, setReadout] = useState(
    "Run a 12-turn hallucination duel to compare unguarded RAG outputs vs. Vouch strict span quarantine."
  );

  const apiBase =
    typeof window !== "undefined" && window.location.port === "3000"
      ? "http://localhost:4000"
      : "";

  async function runDuel(kind: "BYPASS" | "STRICT") {
    setBusy(true);
    setMode(kind);

    try {
      await fetch(`${apiBase}/admin/reset`, { method: "POST" });
      await fetch(`${apiBase}/admin/policy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enforcementMode: kind === "STRICT" ? "STRICT_QUARANTINE" : "BYPASS",
          hallucinationInjectionPct: 50,
          breakerEnabled: false,
        }),
      });

      let leaked = 0;

      for (let i = 0; i < 12; i++) {
        const res = await fetch(`${apiBase}/api/rag-turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            forceHallucination: i % 2 === 1,
            scenarioIndex: i,
          }),
        });
        const json = await res.json();
        if (kind === "BYPASS" && json.trace?.quarantinedClaims > 0) {
          leaked += json.trace.quarantinedClaims;
        }
      }

      const health = await (await fetch(`${apiBase}/health`)).json();
      const totalClaims = health.stats?.totalClaimsEvaluated ?? 24;
      const grounded = health.stats?.groundedClaimsCount ?? 0;
      const quarantined = health.stats?.quarantinedClaimsCount ?? 0;

      setClaimsEvaluated(totalClaims);
      setGroundedDelivered(grounded);
      setQuarantinedBlocked(kind === "STRICT" ? quarantined : 0);
      setUnverifiedLeaked(leaked);

      if (kind === "BYPASS") {
        setReadout(
          `Bypass mode leaked ${leaked} fabricated numeric/entity claims directly to callers across 12 RAG turns.`
        );
      } else {
        setReadout(
          `Vouch verified ${grounded} grounded claims with exact source spans and quarantined ${quarantined} fabricated claims (0 leaked).`
        );
      }
    } catch {
      setReadout("Start @vouch/proxy on port 4000 to execute the live duel.");
    } finally {
      setBusy(false);
    }
  }

  const tiltDeg =
    mode === "BYPASS" && unverifiedLeaked > 0
      ? Math.min(11, 4 + Math.floor(unverifiedLeaked / 2))
      : 0;

  return (
    <div className="relative mx-auto max-w-xl py-4">
      {/* Top-Right Floating Dark HUD Pill (Saffron-inspired) */}
      <div className="surface-hud-pill relative z-20 ml-auto mb-[-16px] mr-3 w-fit px-3.5 py-2">
        <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-zinc-400">
          Grounding control
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-xs font-semibold text-white">
          <span
            className={`h-2 w-2 rounded-full ${
              mode === "BYPASS" ? "bg-rose-500" : "bg-[#2B85C9]"
            }`}
          />
          {mode === "BYPASS" ? "Guardrails bypassed" : "Policy enforced"}
        </div>
      </div>

      {/* Main Crisp White Alabaster Instrument Card (Tally + Saffron fusion) */}
      <div className="surface-white-instrument relative z-10 p-6">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 pb-4">
          <div>
            <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-[#00223E]">
              LIVE BENCH INSTRUMENT // 12-TURN RAG DUEL
            </span>
            <h2 className="font-display text-lg font-extrabold text-zinc-950">
              Hallucination Drift vs. Span Parity
            </h2>
          </div>

          <span
            className={`rounded px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase tracking-wider ${
              mode === "IDLE"
                ? "border border-zinc-300 bg-zinc-100 text-zinc-700"
                : unverifiedLeaked === 0
                ? "bg-[#00223E] text-white"
                : "bg-rose-600 text-white"
            }`}
          >
            {mode === "IDLE"
              ? "READY"
              : unverifiedLeaked === 0
              ? "0 LEAKED"
              : `${unverifiedLeaked} LEAKED`}
          </span>
        </div>

        {/* Tally Balance-Beam Parity Gauge on Crisp Light Ground */}
        <div className="my-4 rounded-md border border-zinc-200 bg-[#F6F5F1] p-4">
          <svg
            viewBox="0 0 420 124"
            className="w-full"
            role="img"
            aria-label="Grounded Claims vs Leaked Drift Balance Beam"
          >
            {/* Fulcrum */}
            <polygon points="210,72 197,104 223,104" fill="#18181B" />
            <line
              x1="176"
              y1="104"
              x2="244"
              y2="104"
              stroke="#18181B"
              strokeWidth="2.5"
            />

            <g transform={`rotate(${-tiltDeg} 210 70)`}>
              <line
                x1="76"
                y1="70"
                x2="344"
                y2="70"
                stroke={unverifiedLeaked > 0 ? "#DC2626" : "#00223E"}
                strokeWidth="3"
              />
              <circle cx="76" cy="70" r="4.5" fill="#18181B" />
              <circle cx="210" cy="70" r="5.5" fill="#005A8D" />
              <circle
                cx="344"
                cy="70"
                r="4.5"
                fill={unverifiedLeaked > 0 ? "#DC2626" : "#00223E"}
              />

              {/* Left Pan: Verified Claims */}
              <rect
                x="28"
                y="34"
                width="96"
                height="32"
                rx="3"
                fill="#FFFFFF"
                stroke="#18181B"
                strokeWidth="1.4"
              />
              <text
                x="76"
                y="47"
                textAnchor="middle"
                className="fill-zinc-500 font-mono-tabular text-[8px] font-bold uppercase"
              >
                GROUNDED
              </text>
              <text
                x="76"
                y="60"
                textAnchor="middle"
                className="fill-zinc-950 font-mono-tabular text-[11px] font-bold"
              >
                {groundedDelivered} CLAIMS
              </text>

              {/* Right Pan: Leaked / Unverified Drift */}
              <rect
                x="296"
                y="34"
                width="96"
                height="32"
                rx="3"
                fill="#FFFFFF"
                stroke={unverifiedLeaked > 0 ? "#DC2626" : "#00223E"}
                strokeWidth="1.4"
              />
              <text
                x="344"
                y="47"
                textAnchor="middle"
                className="fill-zinc-500 font-mono-tabular text-[8px] font-bold uppercase"
              >
                UNVERIFIED LEAK
              </text>
              <text
                x="344"
                y="60"
                textAnchor="middle"
                className={`font-mono-tabular text-[11px] font-bold ${
                  unverifiedLeaked > 0 ? "fill-rose-600" : "fill-[#00223E]"
                }`}
              >
                {unverifiedLeaked} CLAIMS
              </text>
            </g>
          </svg>

          <div className="mt-1 flex items-center justify-between border-t border-zinc-200 pt-2.5 font-mono-tabular text-[11px] font-bold">
            <span className="text-zinc-600">
              EVALUATED: <strong className="text-zinc-950">{claimsEvaluated}</strong>
            </span>
            <span className="text-[#00223E]">
              QUARANTINED: <strong>{quarantinedBlocked}</strong>
            </span>
            <span className={unverifiedLeaked > 0 ? "text-rose-600" : "text-[#00223E]"}>
              LEAKED: <strong>{unverifiedLeaked}</strong>
            </span>
          </div>
        </div>

        {/* Two High-Contrast Buttons (Tally layout in Apple/Uber black & white) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void runDuel("BYPASS")}
            className="tactile-press flex items-center justify-center gap-2 rounded-md border border-rose-300 bg-rose-50 px-3 py-2.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-rose-700 hover:bg-rose-100 disabled:opacity-50"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            1. UNGUARDED RAG BURST
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void runDuel("STRICT")}
            className="tactile-press flex items-center justify-center gap-2 rounded-md bg-zinc-950 px-3 py-2.5 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5 text-[#499CD1]" />
            2. VOUCH STRICT BURST
          </button>
        </div>

        {/* Readout strip */}
        <div className="mt-3.5 flex items-start gap-2 rounded-md border border-zinc-200 bg-[#F6F5F1] p-3 font-mono-tabular text-[11px] leading-relaxed text-zinc-700">
          <Play className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00223E]" />
          <span>{readout}</span>
        </div>
      </div>

      {/* Bottom-Left Floating Dark Activity Bar Widget (Saffron-inspired) */}
      <div className="surface-hud-pill relative z-20 mt-[-14px] ml-3 w-fit px-4 py-2.5">
        <div className="font-mono-tabular text-[9px] uppercase tracking-wider text-zinc-400">
          Claim attribution
        </div>
        <div className="mt-0.5 text-xs font-semibold text-white">
          Spans verified
        </div>
        <div className="mt-2 flex items-end gap-1.5">
          {[45, 70, 55, 90, 75, 100].map((h, idx) => (
            <span
              key={idx}
              className="w-2 rounded-xs bg-[#2B85C9]"
              style={{ height: `${Math.round((h / 100) * 18)}px` }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}