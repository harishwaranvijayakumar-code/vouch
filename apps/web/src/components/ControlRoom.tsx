"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  RotateCcw,
  Send,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import {
  INITIAL_TELEMETRY,
  type TelemetryPayload,
  type VerificationTrace,
  type VouchPolicyConfig,
} from "@/types/telemetry";
import { AttributionLedgerDeck } from "./AttributionLedgerDeck";
import { CircuitSchematicDeck } from "./CircuitSchematicDeck";

export function ControlRoom() {
  const [data, setData] = useState<TelemetryPayload>(INITIAL_TELEMETRY);
  const [connected, setConnected] = useState(false);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<VerificationTrace | null>(null);
  const [busy, setBusy] = useState(false);

  const apiBase =
    typeof window !== "undefined" && window.location.port === "3000"
      ? "http://localhost:4000"
      : "";

  useEffect(() => {
    const es = new EventSource(`${apiBase}/events`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);

    es.addEventListener("telemetry", (ev) => {
      if (paused) return;
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as TelemetryPayload;
        setData(parsed);
      } catch {
        // Ignore malformed SSE payload
      }
    });

    return () => {
      es.close();
    };
  }, [apiBase, paused]);

  const applyPolicy = useCallback(
    async (patch: Partial<VouchPolicyConfig>) => {
      await fetch(`${apiBase}/admin/policy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    },
    [apiBase]
  );

  async function setWorkload(rps: number) {
    await fetch(`${apiBase}/admin/traffic`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rps, durationSec: 45 }),
    });
  }

  async function triggerSingleProbe() {
    setBusy(true);
    try {
      const res = await fetch(`${apiBase}/api/rag-turn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ forceHallucination: true }),
      });
      const json = await res.json();
      if (json?.trace) setSelected(json.trace);
    } finally {
      setBusy(false);
    }
  }

  async function applyScenario(mode: "NOMINAL" | "STORM" | "BYPASS") {
    setBusy(true);
    try {
      if (mode === "NOMINAL") {
        await applyPolicy({
          enforcementMode: "STRICT_QUARANTINE",
          hallucinationInjectionPct: 25,
          breakerEnabled: false,
        });
        await setWorkload(24);
      } else if (mode === "STORM") {
        await applyPolicy({
          enforcementMode: "STRICT_QUARANTINE",
          hallucinationInjectionPct: 75,
          breakerEnabled: true,
          maxConsecutiveHallucinations: 4,
        });
        await setWorkload(55);
      } else {
        await applyPolicy({
          enforcementMode: "BYPASS",
          hallucinationInjectionPct: 50,
          breakerEnabled: false,
        });
        await setWorkload(35);
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReset() {
    setBusy(true);
    setSelected(null);
    try {
      await fetch(`${apiBase}/admin/reset`, { method: "POST" });
    } finally {
      setBusy(false);
    }
  }

  const isBypassed = data.policy.enforcementMode === "BYPASS";
  const unverifiedLeaked = isBypassed ? data.stats.quarantinedClaimsCount : 0;
  const tiltDeg =
    unverifiedLeaked > 0
      ? Math.min(11, 4 + Math.floor(unverifiedLeaked / 3))
      : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Command Header */}
      <div className="space-y-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 font-mono-tabular text-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                connected ? "bg-[#2B85C9]" : "bg-rose-500"
              }`}
            />
            <span className="font-semibold uppercase tracking-wider text-zinc-400">
              {connected ? "LIVE SSE TELEMETRY (250MS)" : "CONNECTING..."} ·{" "}
              {data.instanceId.toUpperCase()}
            </span>
          </div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Claim Attribution &amp; Hallucination Quarantine Deck
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void applyScenario("NOMINAL")}
            className="tactile-press flex items-center gap-1.5 rounded-md border border-white/20 bg-[#121214] px-3.5 py-2 font-mono-tabular text-xs font-bold uppercase tracking-wider text-white hover:border-white/40"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[#499CD1]" />
            STRICT QUARANTINE
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void applyScenario("STORM")}
            className="tactile-press flex items-center gap-1.5 rounded-md bg-[#00223E] border border-[#2B85C9]/60 px-3.5 py-2 font-mono-tabular text-xs font-bold uppercase tracking-wider text-white hover:bg-[#003152]"
          >
            <Flame className="h-3.5 w-3.5" />
            HALLUCINATION STORM
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerSingleProbe()}
            className="tactile-press flex items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-500/10 px-3.5 py-2 font-mono-tabular text-xs font-bold uppercase tracking-wider text-amber-300"
          >
            <Send className="h-3.5 w-3.5" />
            INJECT &amp; INSPECT TURN
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void applyScenario("BYPASS")}
            className="tactile-press flex items-center gap-1.5 rounded-md border border-rose-400/40 bg-rose-500/10 px-3.5 py-2 font-mono-tabular text-xs font-bold uppercase tracking-wider text-rose-300"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            BYPASS GATE
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleReset()}
            className="tactile-press flex items-center gap-1.5 rounded-md bg-white px-3.5 py-2 font-mono-tabular text-xs font-bold uppercase tracking-wider text-zinc-950 hover:bg-zinc-100"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RESET
          </button>
        </div>
      </div>

      {/* Section 01: High-Contrast White Alabaster Parity Instrument (Tally + Apple Light Surface) */}
      <section className="surface-white-instrument p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-4">
          <div className="flex items-center gap-3">
            <span className="rounded bg-zinc-950 px-2.5 py-1 font-mono-tabular text-[11px] font-extrabold uppercase tracking-wider text-white">
              01 // GROUNDING PARITY
            </span>
            <h2 className="font-display text-lg font-extrabold text-zinc-950">
              Source Chunk Entailment vs. Delivered Caller State
            </h2>
          </div>

          <span
            className={`rounded px-3 py-1 font-mono-tabular text-xs font-bold uppercase tracking-wider ${
              unverifiedLeaked === 0
                ? "bg-[#00223E] text-white"
                : "bg-rose-600 text-white"
            }`}
          >
            {unverifiedLeaked === 0
              ? `100% SPAN-VERIFIED · ${data.audit.groundingRatePct}% RAW GROUNDING`
              : `GUARDRAIL BYPASSED · ${unverifiedLeaked} UNVERIFIED LEAKED`}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Left Box */}
          <div className="flex flex-col justify-between rounded-md border border-zinc-200 bg-[#F6F5F1] p-4">
            <div className="flex items-center justify-between font-mono-tabular text-[11px] text-zinc-500">
              <span>CLAIMS EVALUATED</span>
              <span>TURNS: {data.stats.totalVerifications}</span>
            </div>
            <div className="my-2 font-mono-tabular text-3xl font-extrabold text-zinc-950">
              {data.stats.totalClaimsEvaluated}
            </div>
            <div className="font-mono-tabular text-[11px] text-zinc-600">
              WORKLOAD:{" "}
              {data.workload.rps > 0
                ? `${data.workload.rps} TURN/S (${data.workload.remainingSec}S)`
                : "IDLE (0 TURN/S)"}
            </div>
          </div>

          {/* Center Balance Beam */}
          <div className="flex flex-col items-center justify-center rounded-md border border-zinc-200 bg-[#F6F5F1] p-4">
            <div
              className={`font-mono-tabular text-[11px] font-bold uppercase ${
                unverifiedLeaked === 0 ? "text-[#00223E]" : "text-rose-600"
              }`}
            >
              {unverifiedLeaked === 0
                ? "DRIFT: 0 UNVERIFIED CLAIMS"
                : `LEAKED CLAIMS: ${unverifiedLeaked}`}
            </div>

            <svg
              viewBox="0 0 280 76"
              className="mt-1 w-full max-w-[260px]"
              role="img"
              aria-label="Grounding Parity Beam"
            >
              <polygon points="140,36 128,64 152,64" fill="#18181B" />
              <line
                x1="112"
                y1="64"
                x2="168"
                y2="64"
                stroke="#18181B"
                strokeWidth="2.5"
              />
              <g transform={`rotate(${-tiltDeg} 140 34)`}>
                <line
                  x1="36"
                  y1="34"
                  x2="244"
                  y2="34"
                  stroke={unverifiedLeaked === 0 ? "#00223E" : "#DC2626"}
                  strokeWidth="3"
                />
                <circle cx="36" cy="34" r="4.5" fill="#18181B" />
                <circle cx="140" cy="34" r="5.5" fill="#005A8D" />
                <circle cx="244" cy="34" r="4.5" fill="#18181B" />
              </g>
            </svg>
          </div>

          {/* Right Box */}
          <div className="flex flex-col justify-between rounded-md border border-zinc-200 bg-[#F6F5F1] p-4">
            <div className="flex items-center justify-between font-mono-tabular text-[11px] text-zinc-500">
              <span>GROUNDED CLAIMS DELIVERED</span>
              <span>QUARANTINED: {data.stats.quarantinedClaimsCount}</span>
            </div>
            <div className="my-2 font-mono-tabular text-3xl font-extrabold text-[#00223E]">
              {data.stats.groundedClaimsCount}
            </div>
            <div className="font-mono-tabular text-[11px] text-zinc-600">
              PASSES: {data.stats.verifiedPasses} · PARTIAL:{" "}
              {data.stats.partialQuarantines}
            </div>
          </div>
        </div>

        {/* 4 Sub-Metric Boxes */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-md border border-zinc-200 bg-[#F6F5F1] p-3.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase text-zinc-500">
              VERIFIED PASS TURNS
            </div>
            <div className="mt-1 font-mono-tabular text-xl font-extrabold text-[#00223E]">
              {data.stats.verifiedPasses}
            </div>
          </div>

          <div className="rounded-md border border-zinc-200 bg-[#F6F5F1] p-3.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase text-zinc-500">
              PARTIAL QUARANTINES
            </div>
            <div className="mt-1 font-mono-tabular text-xl font-extrabold text-[#005A8D]">
              {data.stats.partialQuarantines}
            </div>
          </div>

          <div className="rounded-md border border-zinc-200 bg-[#F6F5F1] p-3.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase text-zinc-500">
              CLAIMS QUARANTINED
            </div>
            <div className="mt-1 font-mono-tabular text-xl font-extrabold text-amber-600">
              {data.stats.quarantinedClaimsCount}
            </div>
          </div>

          <div className="rounded-md border border-zinc-200 bg-[#F6F5F1] p-3.5">
            <div className="font-mono-tabular text-[10px] font-bold uppercase text-zinc-500">
              VERIFICATION P99 RTT
            </div>
            <div className="mt-1 font-mono-tabular text-xl font-extrabold text-zinc-950">
              {data.latency.p99}ms{" "}
              <span className="text-xs font-normal text-zinc-500">
                (p50 {data.latency.p50}ms)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Dark Circuit Schematic & SW1/SW2/SW3 Switchboard */}
      <CircuitSchematicDeck
        enforcementMode={data.policy.enforcementMode}
        hallucinationInjectionPct={data.policy.hallucinationInjectionPct}
        breakerEnabled={data.policy.breakerEnabled}
        breakerTripped={data.audit.breakerTripped}
        minOverlapRatio={data.policy.minOverlapRatio}
        onCycleMode={() => {
          const next =
            data.policy.enforcementMode === "STRICT_QUARANTINE"
              ? "ANNOTATE_ONLY"
              : data.policy.enforcementMode === "ANNOTATE_ONLY"
              ? "BYPASS"
              : "STRICT_QUARANTINE";
          void applyPolicy({ enforcementMode: next });
        }}
        onCycleFaultRate={() => {
          const next =
            data.policy.hallucinationInjectionPct <= 25
              ? 50
              : data.policy.hallucinationInjectionPct <= 50
              ? 80
              : 20;
          void applyPolicy({ hallucinationInjectionPct: next });
        }}
        onToggleBreaker={() => {
          void applyPolicy({ breakerEnabled: !data.policy.breakerEnabled });
        }}
      />

      {/* Sentence-by-Sentence Attribution Inspector Drawer when a trace is clicked */}
      {selected && (
        <div className="surface-white-instrument p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
            <div>
              <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#005A8D]">
                CLAIM-TO-CHUNK ATTRIBUTION INSPECTOR // {selected.id}
              </span>
              <h3 className="font-display text-base font-extrabold text-zinc-950">
                {selected.query}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded bg-zinc-950 px-3 py-1 font-mono-tabular text-[11px] font-bold uppercase text-white"
            >
              DISMISS
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {selected.claims.map((c) => (
              <div
                key={c.claimIndex}
                className={`rounded-md border p-3 ${
                  c.grounded
                    ? "border-[#00223E]/35 bg-[#00223E]/[0.06]"
                    : "border-rose-300 bg-rose-50/70"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    {c.grounded ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00223E]" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <p className="text-xs font-semibold text-zinc-900">
                      {c.claimText}
                    </p>
                  </div>
                  <span className="shrink-0 rounded bg-zinc-950 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-white">
                    {c.grounded
                      ? `${c.attributedChunkId} (${Math.round(c.confidence * 100)}%)`
                      : c.failureReason}
                  </span>
                </div>
                {c.matchedSpan && (
                  <p className="mt-1.5 pl-6 font-mono-tabular text-[11px] text-zinc-600">
                    Source span: &ldquo;{c.matchedSpan}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 03: Claim Ledger */}
      <AttributionLedgerDeck
        traces={data.traces}
        paused={paused}
        onTogglePause={() => setPaused((p) => !p)}
        onSelectTrace={setSelected}
      />
    </div>
  );
}