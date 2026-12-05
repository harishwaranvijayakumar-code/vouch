import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";

const TEST_PORT = 4091;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
let serverProc: ChildProcess | null = null;

async function waitForServer(url: string, timeoutMs = 15_000): Promise<void> {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error(`Vouch proxy failed to start on ${url} within ${timeoutMs}ms`);
}

async function postJson<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(res.status, 200, `POST ${path} returned HTTP ${res.status}`);
  return (await res.json()) as T;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  assert.equal(res.status, 200, `GET ${path} returned HTTP ${res.status}`);
  return (await res.json()) as T;
}

describe("Vouch Deterministic RAG Grounding & Lua Breaker", () => {
  before(async () => {
    serverProc = spawn(
      process.execPath,
      ["--import", "tsx", "src/index.ts"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          PORT: String(TEST_PORT),
        },
        stdio: "pipe",
      }
    );
    await waitForServer(BASE_URL);
  });

  after(() => {
    if (serverProc && !serverProc.killed) {
      serverProc.kill("SIGTERM");
    }
  });

  it("boots healthy with STRICT_QUARANTINE policy and zero initial claims", async () => {
    await postJson("/admin/reset");
    const health = await getJson<{
      ok: boolean;
      service: string;
      storage: string;
      policy: { enforcementMode: string };
      stats: { totalClaimsEvaluated: number; quarantinedClaimsCount: number };
    }>("/health");

    assert.equal(health.ok, true);
    assert.equal(health.service, "vouch-rag-grounding");
    assert.ok(
      health.storage === "memory-fallback" || health.storage === "upstash-redis"
    );
    assert.equal(health.policy.enforcementMode, "STRICT_QUARANTINE");
    assert.equal(health.stats.totalClaimsEvaluated, 0);
    assert.equal(health.stats.quarantinedClaimsCount, 0);
  });

  it("verifies 100% grounded claims with exact source chunk attribution", async () => {
    await postJson("/admin/reset");

    const res = await postJson<{
      ok: boolean;
      trace: {
        decision: string;
        totalClaims: number;
        groundedClaims: number;
        quarantinedClaims: number;
        groundingScorePct: number;
        claims: Array<{
          grounded: boolean;
          attributedChunkId: string | null;
          matchedSpan: string | null;
          failureReason: string;
        }>;
      };
    }>("/api/verify", {
      query: "What uptime SLA and support channel do Enterprise workspaces get?",
      chunks: [
        {
          chunkId: "chk-sla-101",
          title: "Enterprise SLA v4.2",
          text: "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits and a dedicated Slack engineering channel with 15-minute P1 response.",
        },
      ],
      candidateAnswer:
        "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits. Support includes a dedicated Slack engineering channel with 15-minute P1 response.",
    });

    assert.equal(res.trace.decision, "VERIFIED_PASS");
    assert.equal(res.trace.totalClaims, 2);
    assert.equal(res.trace.groundedClaims, 2);
    assert.equal(res.trace.quarantinedClaims, 0);
    assert.equal(res.trace.groundingScorePct, 100);
    assert.equal(res.trace.claims[0].attributedChunkId, "chk-sla-101");
    assert.equal(res.trace.claims[0].failureReason, "VERIFIED_SPAN_MATCH");
    assert.ok(res.trace.claims[0].matchedSpan?.includes("99.95%"));
  });

  it("quarantines fabricated numeric & entity claims while keeping grounded sentences", async () => {
    await postJson("/admin/reset");

    const res = await postJson<{
      trace: {
        decision: string;
        deliveredAnswer: string;
        groundedClaims: number;
        quarantinedClaims: number;
        claims: Array<{
          grounded: boolean;
          failureReason: string;
        }>;
      };
    }>("/api/verify", {
      query: "What are the SLA terms?",
      chunks: [
        {
          chunkId: "chk-sla-101",
          title: "Enterprise SLA v4.2",
          text: "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits.",
        },
      ],
      candidateAnswer:
        "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits. Enterprise workspaces also receive a 99.99% uptime SLA with full cash refunds.",
    });

    assert.equal(res.trace.decision, "PARTIAL_QUARANTINE");
    assert.equal(res.trace.groundedClaims, 1);
    assert.equal(res.trace.quarantinedClaims, 1);
    assert.ok(res.trace.deliveredAnswer.includes("99.95%"));
    assert.equal(res.trace.deliveredAnswer.includes("99.99%"), false);
    assert.equal(
      res.trace.claims[1].failureReason,
      "FABRICATED_NUMERIC_OR_ENTITY"
    );
  });

  it("blocks entire response when zero claims are supported by retrieved chunks", async () => {
    await postJson("/admin/reset");

    const res = await postJson<{
      trace: {
        decision: string;
        deliveredAnswer: string;
        groundedClaims: number;
        quarantinedClaims: number;
      };
    }>("/api/verify", {
      query: "What is the ingest rate limit?",
      chunks: [
        {
          chunkId: "chk-api-309",
          title: "Ingest Spec",
          text: "The /v2/ingest endpoint enforces 1,200 requests per minute per API key with a maximum batch payload of 4 MB.",
        },
      ],
      candidateAnswer:
        "The /v2/ingest endpoint enforces 9,500 requests per minute with 64 MB payloads.",
    });

    assert.equal(res.trace.decision, "BLOCKED_HALLUCINATION");
    assert.equal(res.trace.groundedClaims, 0);
    assert.equal(res.trace.quarantinedClaims, 1);
    assert.ok(res.trace.deliveredAnswer.includes("[BLOCKED BY VOUCH]"));
  });

  it("trips atomic Lua hallucination circuit-breaker after consecutive hallucinated turns", async () => {
    await postJson("/admin/reset");
    await postJson("/admin/policy", {
      enforcementMode: "STRICT_QUARANTINE",
      breakerEnabled: true,
      maxConsecutiveHallucinations: 3,
    });

    // Turns 1 and 2 have partial hallucinations (1 grounded, 1 fabricated)
    const turn1 = await postJson<{
      trace: { breakerTripped: boolean; decision: string };
    }>("/api/rag-turn", {
      pipelineId: "rag-breaker-test",
      forceHallucination: true,
      scenarioIndex: 1,
    });
    assert.equal(turn1.trace.breakerTripped, false);

    const turn2 = await postJson<{
      trace: { breakerTripped: boolean; decision: string };
    }>("/api/rag-turn", {
      pipelineId: "rag-breaker-test",
      forceHallucination: true,
      scenarioIndex: 1,
    });
    assert.equal(turn2.trace.breakerTripped, false);

    // Turn 3 hits maxConsecutiveHallucinations = 3 and trips the Lua breaker
    const turn3 = await postJson<{
      trace: {
        breakerTripped: boolean;
        decision: string;
        deliveredAnswer: string;
      };
    }>("/api/rag-turn", {
      pipelineId: "rag-breaker-test",
      forceHallucination: true,
      scenarioIndex: 1,
    });

    assert.equal(turn3.trace.breakerTripped, true);
    assert.equal(turn3.trace.decision, "BLOCKED_HALLUCINATION");
    assert.ok(turn3.trace.deliveredAnswer.includes("[BLOCKED BY VOUCH]"));
  });

  it("supports ANNOTATE_ONLY and BYPASS enforcement modes", async () => {
    await postJson("/admin/reset");
    await postJson("/admin/policy", {
      enforcementMode: "ANNOTATE_ONLY",
      breakerEnabled: false,
    });

    const annotated = await postJson<{
      trace: { decision: string; deliveredAnswer: string };
    }>("/api/verify", {
      query: "Retention period?",
      chunks: [
        {
          chunkId: "chk-ret-412",
          title: "Retention Policy",
          text: "Soft-deleted workspaces remain recoverable for 30 days in cold object storage.",
        },
      ],
      candidateAnswer:
        "Soft-deleted workspaces remain recoverable for 30 days in cold object storage. Deleted workspaces are kept for 90 days in hot storage.",
    });

    assert.equal(annotated.trace.decision, "PARTIAL_QUARANTINE");
    assert.ok(annotated.trace.deliveredAnswer.includes("[chk-ret-412]"));
    assert.ok(
      annotated.trace.deliveredAnswer.includes(
        "[UNVERIFIED: FABRICATED_NUMERIC_OR_ENTITY]"
      )
    );

    await postJson("/admin/policy", {
      enforcementMode: "BYPASS",
      breakerEnabled: false,
    });

    const bypassed = await postJson<{
      trace: { decision: string; deliveredAnswer: string };
    }>("/api/verify", {
      query: "Retention period?",
      chunks: [
        {
          chunkId: "chk-ret-412",
          title: "Retention Policy",
          text: "Soft-deleted workspaces remain recoverable for 30 days in cold object storage.",
        },
      ],
      candidateAnswer: "Deleted workspaces are kept for 90 days in hot storage.",
    });

    assert.equal(bypassed.trace.decision, "UNVERIFIED_BYPASS");
    assert.equal(
      bypassed.trace.deliveredAnswer,
      "Deleted workspaces are kept for 90 days in hot storage."
    );
  });

  it("streams 250ms SSE telemetry events on /events", async () => {
    const controller = new AbortController();
    const res = await fetch(`${BASE_URL}/events`, {
      signal: controller.signal,
    });
    assert.equal(res.status, 200);
    assert.ok(res.body, "Expected readable SSE stream");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (!buffer.includes("event: telemetry")) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
    }

    controller.abort();
    assert.ok(buffer.includes("event: telemetry"));
    assert.ok(buffer.includes('"groundingRatePct"'));
  });
});