# Vouch · [Try Vouch](https://vouch-h3ur.onrender.com)

[![Vouch CI](https://img.shields.io/github/actions/workflow/status/harishwaranvijayakumar-code/vouch/ci.yml?style=for-the-badge&label=Vouch%20CI)](https://github.com/harishwaranvijayakumar-code/vouch/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Control Plane](https://img.shields.io/badge/Control%20Plane-Nest.js-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Wire Plane](https://img.shields.io/badge/Wire%20Plane-Express-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![Control Deck](https://img.shields.io/badge/Control%20Deck-Next.js%2015-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![State](https://img.shields.io/badge/State-Upstash%20Redis%20Lua-00E9A3?style=for-the-badge&logo=redis&logoColor=black)](https://upstash.com/)

**Vouch** is a deterministic Retrieval-Augmented Generation (RAG) grounding and claim attribution proxy that strips hallucinated numbers, fabricated entities, and unsupported assertions before responses reach callers—without invoking a second slow LLM judge. It decomposes candidate answers into atomic claims, verifies numeric, identifier, and lexical entailment against retrieved source chunks, quarantines unverified statements, and tracks per-pipeline grounding health through an atomic **Redis Lua (`EVAL`) circuit-breaker**.

> **Interactive Control Deck:** Try the 12-turn Hallucination Drift vs. Span Parity duel at `https://vouch-h3ur.onrender.com/` or inspect live `250 ms` Server-Sent Events claim attribution and quarantine telemetry at `https://vouch-h3ur.onrender.com/control-room`.

---

## 1. Problem Formulation: Hallucinated Claims & Secondary LLM Latency

Retrieval-Augmented Generation pipelines routinely synthesize fluent responses that blend accurate citations with fabricated numbers, altered SLA figures, or ungrounded entity identifiers. Using a secondary LLM-as-a-judge to audit responses introduces non-determinism, doubles inference cost, and adds hundreds of milliseconds to tail latency.

Vouch enforces deterministic grounding at the wire proxy boundary before answers are returned:

1. **Clause-Level Quarantine:** Multi-sentence responses are decomposed into atomic claims so unverified statements are stripped cleanly without discarding valid, source-backed facts in the same turn.
2. **Exact Numeric & Identifier Entailment:** High-risk tokens—percentages, currencies, durations, and uppercase identifiers—must appear verbatim in an attributed source chunk alongside sufficient lexical overlap (`minOverlapRatio >= 0.55`).
3. **Stateful Drift Circuit-Breaking:** Consecutive hallucinated turns are tracked atomically per `pipelineId` in Redis Lua, tripping a circuit-breaker when consecutive drift exceeds `maxConsecutiveHallucinations`.

---

## 2. Core Guarantees & Verification Model

Vouch enforces four core guarantees across every verification turn:

* **Atomic Claim Decomposition:** Splits multi-sentence candidate responses into independent factual claims so one fabricated clause never taints verified statements in the same turn.
* **Deterministic Numeric & Entity Guard:** Extracts numbers, percentages, currencies, and uppercase identifiers/acronyms (`99.95%`, `15-minute`, `AES-256-GCM`, `30 days`) and requires exact presence in the attributed source chunk alongside lexical token overlap (`minOverlapRatio >= 0.55`).
* **Atomic Redis Lua Audit & Circuit-Breaker:** Records cumulative turns, grounded claims, quarantined claims, and consecutive hallucinated turns in a single Redis `EVAL` round-trip, tripping the pipeline breaker if consecutive drift exceeds `maxConsecutiveHallucinations`.
* **Dual-Mode Storage:** Uses Upstash Redis (`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`) in production and automatically falls back to an in-memory Lua-compatible store (`memory-fallback`) for zero-config local execution and CI.

---

## 3. System Architecture & Repository Layout

Vouch pairs a **Nest.js control plane** (grounding enforcement policy, overlap thresholds, synthetic hallucination injection, and circuit-breaker configuration) with a low-latency **Express.js wire data plane** (`POST /api/verify`, `POST /api/rag-turn`, `250 ms` Server-Sent Events at `GET /events`, and static hosting for the exported Next.js 15 UI).

```mermaid
flowchart LR
    Client["Caller / RAG Orchestrator<br/>(pipelineId)"]
    Wire["Express.js Wire Plane<br/>(/api/verify, /api/rag-turn, /events)"]
    Control["Nest.js Control Plane<br/>(/admin/policy, /admin/traffic)"]
    Verifier["Deterministic Claim Verifier<br/>(Atomic Split + Numeric/Span Entailment)"]
    Lua["Redis / Upstash Lua Gate<br/>(EVAL Audit + Hallucination Breaker)"]
    Output["Quarantined Response<br/>(Span-Attributed Claims Only)"]

    Client -->|"Candidate Answer + Chunks"| Wire
    Wire --> Verifier
    Verifier -->|"1. Update Grounding Counters"| Lua
    Lua -->|"2. Breaker & Audit State"| Verifier
    Verifier -->|"3. Strip Unverified Claims"| Output
    Output --> Client

    Control -->|"Update Policy & Fault Rate"| Wire
```

### Repository Layout

```text
vouch/
├── apps/
│   ├── proxy/                      # Nest.js Control Plane + Express.js Wire Plane
│   │   ├── src/
│   │   │   ├── control/            # Nest.js GroundingPolicyService & VouchControlModule
│   │   │   ├── data/               # Express.js wire router, 250ms SSE & static UI host
│   │   │   ├── grounding-store.ts  # Atomic Redis Lua audit & circuit-breaker
│   │   │   └── verifier-engine.ts  # Atomic claim splitter & span entailment engine
│   │   ├── test/vouch.test.ts      # Node test runner deterministic grounding suite (7 tests)
│   │   └── bench/run-bench.ts     # 24-worker concurrent hallucination benchmark
│   └── web/                        # Next.js 15 static export (Control Deck & Duel UI)
│       └── src/
│           ├── app/                # Landing page (/) & Claim Attribution Deck (/control-room)
│           └── components/         # Grounding parity beam, circuit schematic & claim ledger
├── .github/workflows/ci.yml        # GitHub Actions CI (typecheck, test, build, bench)
└── render.yaml                     # Render web service deployment blueprint
```

---

## 4. 24-Worker Hallucination Quarantine Benchmark

Measured via `npm run bench` across **24 concurrent workers** executing **15 RAG turns per worker** (`360` turns and `720` total claims evaluated) under a **40%** injected hallucination turn rate:

| Metric | Unguarded RAG Baseline (`BYPASS`) | Vouch (`STRICT_QUARANTINE`) | Impact |
| :--- | :---: | :---: | :--- |
| **Total Claims Evaluated** | `720` | **`720`** | Identical 360-turn workload |
| **Grounded Claims Delivered** | `380` | **`380`** | `100%` recall on valid facts |
| **Unverified Claims Quarantined** | `0 / 340` (`0.00%`) | **`340 / 340` (`100.00%`)** | **`100%` hallucination block rate** |
| **Unverified Claims Leaked** | `340 / 720` (`47.22%`) | **`0 / 720` (`0.00%`)** | **Zero fabricated claims leaked** |
| **End-to-End p50 Latency** | `36.38 ms` | **`30.89 ms`** | Sub-31 ms median RTT |
| **End-to-End p95 Latency** | `75.51 ms` | **`43.21 ms`** | `-42.8%` p95 tail latency |
| **End-to-End p99 Latency** | `102.93 ms` | **`45.41 ms`** | `-55.9%` p99 tail latency |

### Empirical Takeaways
* **Zero Leaked Hallucinations With 100% Valid-Fact Recall:** Vouch quarantined all `340` unverified claims (`47.22%` leak rate $\rightarrow$ `0.00%`) while preserving all `380` source-grounded claims without distortion.
* **55.9% Lower `p99` Tail Latency:** Deterministic span entailment and single-roundtrip Redis Lua accounting reduced `p99` latency from `102.93 ms` to `45.41 ms` (`p95` from `75.51 ms` to `43.21 ms`).

---

## 5. HTTP & Telemetry API

Vouch exposes verification, simulation, policy control, telemetry, and health endpoints across the Express wire plane and Nest.js control plane:

| Method | Endpoint | Plane | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/verify` | Wire | Evaluates `{ pipelineId, query, chunks, candidateAnswer }` and returns span-attributed claims |
| `POST` | `/api/rag-turn` | Wire | Runs an end-to-end simulated RAG retrieval + verification turn with configurable fault injection |
| `GET` | `/events` | Wire | Streams live telemetry snapshots every `250 ms` over Server-Sent Events |
| `POST` | `/admin/policy` | Control | Updates `enforcementMode`, `minOverlapRatio`, `hallucinationInjectionPct`, and Lua breaker rules |
| `POST` | `/admin/traffic` | Control | Starts synthetic background load (`{ rps, durationSec }`) |
| `POST` | `/admin/reset` | Control | Resets claim counters, traces, and Redis Lua audit state |
| `GET` | `/health` | Control | Returns service status, storage backend, latency percentiles, and cumulative grounding stats |
| `GET` | `/ready` | Control | Verifies Redis connectivity and ping latency |

---

## 6. Local Development & Render Deployment

### Prerequisites & Quick Start

Requires Node.js `>= 20` (tested on Node `22`) and npm `>= 10`.

```bash
# 1. Install workspace dependencies
npm install

# 2. Typecheck both @vouch/proxy and @vouch/web
npm run typecheck

# 3. Run the 7-test deterministic grounding & Lua breaker suite
npm test

# 4. Build the Next.js static UI bundle (apps/web/out)
npm run build

# 5. Run the 24-worker hallucination quarantine benchmark
npm run bench

# 6. Start the unified proxy + UI server on http://localhost:4000
npm start
```

Open `http://localhost:4000/` for the interactive 12-turn Hallucination Drift vs. Span Parity duel or `http://localhost:4000/control-room` for the live `250 ms` SSE Claim Attribution & Quarantine Deck.

### Deploying to Render

This repository includes a `render.yaml` Blueprint for single-service deployment on Render:

1. Push the repository to GitHub.
2. In the **Render Dashboard**, select **New + -> Blueprint** and connect your `vouch` repository.
3. Render automatically runs `npm ci && npm run build`, starts the server with `npm start`, and monitors `/health`.
4. Optionally add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` under **Environment** to switch the Navbar badge from `LOCAL LUA` to `UPSTASH LUA`; leave unset to use the built-in in-memory Lua engine.
