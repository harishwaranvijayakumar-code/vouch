"use client";

import { useState } from "react";
import { Pause, Play } from "lucide-react";
import type { VerificationTrace } from "@/types/telemetry";

interface AttributionLedgerDeckProps {
  traces: VerificationTrace[];
  paused: boolean;
  onTogglePause: () => void;
  onSelectTrace: (trace: VerificationTrace) => void;
}

type FilterTab = "ALL" | "VERIFIED_PASS" | "PARTIAL_QUARANTINE" | "BLOCKED";

export function AttributionLedgerDeck({
  traces,
  paused,
  onTogglePause,
  onSelectTrace,
}: AttributionLedgerDeckProps) {
  const [filter, setFilter] = useState<FilterTab>("ALL");

  const filtered = traces.filter((t) => {
    if (filter === "VERIFIED_PASS") return t.decision === "VERIFIED_PASS";
    if (filter === "PARTIAL_QUARANTINE")
      return t.decision === "PARTIAL_QUARANTINE";
    if (filter === "BLOCKED")
      return (
        t.decision === "BLOCKED_HALLUCINATION" ||
        t.decision === "UNVERIFIED_BYPASS"
      );
    return true;
  });

  function badgeClass(item: VerificationTrace) {
    if (item.decision === "VERIFIED_PASS") {
      return "border-[#2B85C9]/50 bg-[#00223E] text-[#7BBAD5]";
    }
    if (item.decision === "PARTIAL_QUARANTINE") {
      return "border-amber-400/40 bg-amber-500/15 text-amber-300";
    }
    return "border-rose-400/40 bg-rose-500/15 text-rose-300";
  }

  return (
    <section className="surface-dark-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <span className="rounded bg-[#00223E] border border-[#2B85C9]/60 px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase tracking-wider text-white">
            03 // CLAIM LEDGER
          </span>
          <h2 className="font-display text-lg font-bold text-white">
            Sentence-Level Attribution &amp; Quarantine Audit Stream
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            ["ALL", "VERIFIED_PASS", "PARTIAL_QUARANTINE", "BLOCKED"] as FilterTab[]
          ).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded border px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                filter === tab
                  ? "border-white bg-white text-zinc-950"
                  : "border-white/15 bg-black text-zinc-400 hover:text-white"
              }`}
            >
              {tab.replace("_", " ")}
            </button>
          ))}
          <button
            type="button"
            onClick={onTogglePause}
            className="tactile-press ml-1 flex items-center gap-1 rounded border border-white/20 bg-black px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase text-white"
          >
            {paused ? (
              <>
                <Play className="h-3 w-3 text-[#499CD1]" /> RESUME
              </>
            ) : (
              <>
                <Pause className="h-3 w-3 text-amber-400" /> FREEZE
              </>
            )}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-left font-mono-tabular text-xs">
          <thead>
            <tr className="border-b border-white/10 text-[10px] uppercase tracking-wider text-zinc-400">
              <th className="px-3 py-2.5">Trace</th>
              <th className="px-3 py-2.5">Query Prompt</th>
              <th className="px-3 py-2.5">Grounded</th>
              <th className="px-3 py-2.5">Quarantined</th>
              <th className="px-3 py-2.5">Decision</th>
              <th className="px-3 py-2.5 text-right">Verify RTT</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filtered.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-3 py-8 text-center text-zinc-400"
                >
                  No RAG verification turns recorded yet. Click a scenario
                  button in the top bar to begin.
                </td>
              </tr>
            ) : (
              filtered.slice(0, 18).map((item) => (
                <tr
                  key={item.id}
                  onClick={() => onSelectTrace(item)}
                  className="cursor-pointer transition-colors hover:bg-white/[0.04]"
                >
                  <td className="px-3 py-2.5 font-bold text-white">
                    {item.id.slice(0, 14)}
                  </td>
                  <td className="max-w-xs truncate px-3 py-2.5 text-zinc-300">
                    {item.query}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-[#499CD1]">
                    {item.groundedClaims}/{item.totalClaims}
                  </td>
                  <td className="px-3 py-2.5 font-bold text-amber-400">
                    {item.quarantinedClaims}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeClass(
                        item
                      )}`}
                    >
                      {item.decision.replace("_", " ")}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-white">
                    {item.latencyMs}ms
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}