import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import type { GroundingPolicyService } from "../control/policy.module.js";
import {
  getStorageMode,
  pingRedis,
  resetGroundingStore,
} from "../grounding-store.js";
import type { ClaimVerifierEngine, SourceChunk } from "../verifier-engine.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const STATIC_WEB_ROOT = path.resolve(__dirname, "../../../web/out");

export function createWireApp(params: {
  instanceId: string;
  engine: ClaimVerifierEngine;
  policyService: GroundingPolicyService;
}) {
  const { instanceId, engine, policyService } = params;

  let workloadTimer: NodeJS.Timeout | null = null;
  let workloadRps = 0;
  let workloadEndsAt = 0;

  function stopWorkload(): void {
    if (workloadTimer) {
      clearInterval(workloadTimer);
      workloadTimer = null;
    }
    workloadRps = 0;
    workloadEndsAt = 0;
  }

  function startWorkload(rps: number, durationSec: number): void {
    stopWorkload();
    if (rps <= 0) return;

    workloadRps = Math.min(120, Math.max(1, rps));
    workloadEndsAt = Date.now() + durationSec * 1000;

    const tickMs = 100;
    const batch = Math.max(1, Math.round((workloadRps * tickMs) / 1000));

    workloadTimer = setInterval(() => {
      if (Date.now() >= workloadEndsAt) {
        stopWorkload();
        return;
      }

      for (let i = 0; i < batch; i++) {
        void engine.executeSimulatedRagTurn();
      }
    }, tickMs);
  }

  const app = express();
  app.use(express.json());
  app.use(
    cors({
      origin: "*",
      exposedHeaders: [
        "X-Vouch-Decision",
        "X-Vouch-Grounded-Claims",
        "X-Vouch-Quarantined-Claims",
        "X-Vouch-Grounding-Score",
      ],
    })
  );

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "vouch-rag-grounding",
      instanceId,
      storage: getStorageMode(),
      audit: engine.getAuditSnapshot(),
      latency: engine.getLatencyPercentiles(),
      stats: engine.stats,
      policy: engine.policy,
    });
  });

  app.get("/ready", async (_req, res) => {
    try {
      const ping = await pingRedis();
      res.json({
        ready: true,
        storage: getStorageMode(),
        redisPingMs: ping.latencyMs,
      });
    } catch (err) {
      res.status(503).json({
        ready: false,
        storage: getStorageMode(),
        error: err instanceof Error ? err.message : "Redis readiness failed",
      });
    }
  });

  // Deterministic RAG Claim Attribution & Grounding Verification Endpoint
  app.post("/api/verify", async (req, res) => {
    const body = req.body ?? {};
    const query =
      typeof body.query === "string" && body.query.trim()
        ? body.query.trim()
        : "Summarize workspace SLA guarantees.";
    const candidateAnswer =
      typeof body.candidateAnswer === "string" && body.candidateAnswer.trim()
        ? body.candidateAnswer.trim()
        : "Enterprise workspaces receive a 99.95% monthly uptime SLA.";
    const chunks: SourceChunk[] = Array.isArray(body.chunks) ? body.chunks : [];
    const pipelineId =
      typeof body.pipelineId === "string" && body.pipelineId.trim()
        ? body.pipelineId.trim()
        : "rag-prod-default";

    const trace = await engine.verifyResponse({
      pipelineId,
      query,
      chunks,
      candidateAnswer,
    });

    res.setHeader("X-Vouch-Decision", trace.decision);
    res.setHeader("X-Vouch-Grounded-Claims", String(trace.groundedClaims));
    res.setHeader("X-Vouch-Quarantined-Claims", String(trace.quarantinedClaims));
    res.setHeader("X-Vouch-Grounding-Score", String(trace.groundingScorePct));

    res.json({ ok: true, trace });
  });

  // End-to-End Simulated RAG Retrieval + Verification Turn
  app.post("/api/rag-turn", async (req, res) => {
    const body = req.body ?? {};
    const trace = await engine.executeSimulatedRagTurn({
      pipelineId:
        typeof body.pipelineId === "string" ? body.pipelineId : "rag-prod-default",
      forceHallucination:
        typeof body.forceHallucination === "boolean"
          ? body.forceHallucination
          : undefined,
      scenarioIndex:
        typeof body.scenarioIndex === "number" ? body.scenarioIndex : undefined,
    });

    res.setHeader("X-Vouch-Decision", trace.decision);
    res.setHeader("X-Vouch-Grounded-Claims", String(trace.groundedClaims));
    res.setHeader("X-Vouch-Quarantined-Claims", String(trace.quarantinedClaims));
    res.setHeader("X-Vouch-Grounding-Score", String(trace.groundingScorePct));

    res.json({ ok: true, trace });
  });

  // Nest.js Control Plane Endpoints (Policy, Hallucination Injection & Reset)
  app.post("/admin/policy", (req, res) => {
    const out = policyService.applyPolicy(req.body ?? {});
    res.json(out);
  });

  app.post("/admin/traffic", (req, res) => {
    const body = req.body ?? {};
    const rps = typeof body.rps === "number" ? body.rps : 0;
    const durationSec =
      typeof body.durationSec === "number" ? body.durationSec : 40;
    startWorkload(rps, durationSec);
    res.json({
      ok: true,
      workload: {
        rps: workloadRps,
        remainingSec: Math.max(0, Math.round((workloadEndsAt - Date.now()) / 1000)),
      },
    });
  });

  app.post("/admin/reset", async (_req, res) => {
    stopWorkload();
    engine.resetStats();
    await resetGroundingStore();
    res.json({ ok: true });
  });

  // 250ms Server-Sent Events (SSE) Telemetry Stream
  app.get("/events", (req, res) => {
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();

    const interval = setInterval(() => {
      const payload = {
        timestamp: Date.now(),
        instanceId,
        storage: getStorageMode(),
        audit: engine.getAuditSnapshot(),
        latency: engine.getLatencyPercentiles(),
        stats: engine.stats,
        policy: engine.policy,
        workload: {
          rps: workloadRps,
          remainingSec: Math.max(0, Math.round((workloadEndsAt - Date.now()) / 1000)),
        },
        traces: engine.getRecentTraces(35),
      };
      res.write(`event: telemetry\n`);
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }, 250);

    req.on("close", () => {
      clearInterval(interval);
      res.end();
    });
  });

  // Serve Static Next.js 15 Export in Single-Service Production Mode
  app.use(express.static(STATIC_WEB_ROOT));
  app.get("*", (_req, res) => {
    res.sendFile(path.join(STATIC_WEB_ROOT, "index.html"));
  });

  return app;
}