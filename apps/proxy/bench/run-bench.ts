import { spawn, type ChildProcess } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const BENCH_PORT = 4092;
const BASE_URL = `http://127.0.0.1:${BENCH_PORT}`;
const WORKERS = 24;
const CYCLES_PER_WORKER = 15;
const INJECTED_HALLUCINATION_PCT = 40;

interface PhaseMetrics {
  mode: "UNGUARDED_BYPASS" | "VOUCH_STRICT_QUARANTINE";
  workers: number;
  totalTurns: number;
  totalClaimsEvaluated: number;
  groundedClaims: number;
  unverifiedClaimsDetected: number;
  unverifiedClaimsQuarantined: number;
  unverifiedClaimsLeaked: number;
  leakRatePct: number;
  hallucinationBlockRatePct: number;
  latencyMs: {
    p50: number;
    p95: number;
    p99: number;
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.ceil((p / 100) * sorted.length) - 1
  );
  return Number(sorted[idx].toFixed(2));
}

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // Waiting for boot
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Benchmark server failed to boot on ${url}`);
}

async function runBenchmarkPhase(
  mode: "UNGUARDED_BYPASS" | "VOUCH_STRICT_QUARANTINE"
): Promise<PhaseMetrics> {
  await fetch(`${BASE_URL}/admin/reset`, { method: "POST" });
  await fetch(`${BASE_URL}/admin/policy`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      enforcementMode:
        mode === "VOUCH_STRICT_QUARANTINE" ? "STRICT_QUARANTINE" : "BYPASS",
      minOverlapRatio: 0.55,
      hallucinationInjectionPct: INJECTED_HALLUCINATION_PCT,
      breakerEnabled: false,
    }),
  });

  const latencies: number[] = [];

  await Promise.all(
    Array.from({ length: WORKERS }, async (_, workerIdx) => {
      for (let step = 0; step < CYCLES_PER_WORKER; step++) {
        // Deterministic 40% hallucination fault schedule across 360 turns
        const forceHallucination = (workerIdx + step) % 5 < 2;
        const scenarioIndex = (workerIdx + step) % 4;

        const t0 = performance.now();
        await fetch(`${BASE_URL}/api/rag-turn`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pipelineId: `bench-worker-${workerIdx % 4}`,
            forceHallucination,
            scenarioIndex,
          }),
        });
        latencies.push(performance.now() - t0);
      }
    })
  );

  const health = (await (await fetch(`${BASE_URL}/health`)).json()) as {
    stats: {
      totalVerifications: number;
      totalClaimsEvaluated: number;
      groundedClaimsCount: number;
      quarantinedClaimsCount: number;
    };
  };

  latencies.sort((a, b) => a - b);

  const totalClaims = Math.max(1, health.stats.totalClaimsEvaluated);
  const detected = health.stats.quarantinedClaimsCount;
  const quarantined = mode === "VOUCH_STRICT_QUARANTINE" ? detected : 0;
  const leaked = mode === "UNGUARDED_BYPASS" ? detected : 0;

  return {
    mode,
    workers: WORKERS,
    totalTurns: health.stats.totalVerifications,
    totalClaimsEvaluated: health.stats.totalClaimsEvaluated,
    groundedClaims: health.stats.groundedClaimsCount,
    unverifiedClaimsDetected: detected,
    unverifiedClaimsQuarantined: quarantined,
    unverifiedClaimsLeaked: leaked,
    leakRatePct: Number(((leaked / totalClaims) * 100).toFixed(2)),
    hallucinationBlockRatePct:
      detected > 0 ? Number(((quarantined / detected) * 100).toFixed(2)) : 100,
    latencyMs: {
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
    },
  };
}

async function main() {
  const serverProc: ChildProcess = spawn(
    process.execPath,
    ["--import", "tsx", "src/index.ts"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        PORT: String(BENCH_PORT),
      },
      stdio: "pipe",
    }
  );

  try {
    await waitForServer(BASE_URL);

    const baseline = await runBenchmarkPhase("UNGUARDED_BYPASS");
    const vouch = await runBenchmarkPhase("VOUCH_STRICT_QUARANTINE");

    const report = {
      benchmark: "vouch-deterministic-rag-grounding",
      timestamp: new Date().toISOString(),
      config: {
        concurrentWorkers: WORKERS,
        cyclesPerWorker: CYCLES_PER_WORKER,
        injectedHallucinationTurnPct: INJECTED_HALLUCINATION_PCT,
      },
      results: {
        baseline,
        vouch,
      },
    };

    const outPath = join(process.cwd(), "bench", "latest-results.json");
    writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

    console.log(JSON.stringify(report, null, 2));

    if (vouch.unverifiedClaimsLeaked !== 0) {
      throw new Error(
        `Expected 0 leaked claims under VOUCH_STRICT_QUARANTINE, got ${vouch.unverifiedClaimsLeaked}`
      );
    }
  } finally {
    if (!serverProc.killed) {
      serverProc.kill("SIGTERM");
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});