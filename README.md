# Vouch — Deterministic RAG Grounding & Claim Attribution Proxy

Vouch eliminates hallucinated numbers, fabricated entities, and unsupported assertions in Retrieval-Augmented Generation (RAG) responses without invoking a second slow LLM judge. It decomposes candidate answers into atomic claims, verifies numeric, identifier, and lexical entailment against retrieved source chunks, quarantines unverified statements before delivery, and tracks per-pipeline grounding health via an atomic **Redis Lua (`EVAL`) circuit-breaker**.

---

## Architecture

Vouch pairs a **Nest.js control plane** (grounding enforcement policy, overlap thresholds, synthetic hallucination injection, circuit-breaker configuration) with a low-latency **Express.js wire data plane** (`/api/verify`, `/api/rag-turn`, `250 ms` Server-Sent Events telemetry, and static Next.js 15 UI hosting).

```mermaid
flowchart LR
    Client["Caller / RAG Orchestrator\n(pipelineId)"]
    Wire["Express.js Wire Plane\n(/api/verify, /api/rag-turn, /events)"]
    Control["Nest.js Control Plane\n(/admin/policy, /admin/traffic)"]
    Verifier["Deterministic Claim Verifier\n(Atomic Split + Numeric/Span Entailment)"]
    Lua["Redis / Upstash Lua Gate\n(EVAL Audit + Hallucination Breaker)"]
    Output["Quarantined Response\n(Span-Attributed Claims Only)"]

    Client -->|Candidate Answer + Chunks| Wire
    Wire --> Verifier
    Verifier -->|1. Update Grounding Counters| Lua
    Lua -->|2. Breaker & Audit State| Verifier
    Verifier -->|3. Strip Unverified Claims| Output
    Output --> Client

    Control -->|Update Policy & Fault Rate| Wire
```

### Core Guarantees

1. **Atomic Claim Decomposition:** Splits multi-sentence candidate responses into independent factual claims so one fabricated clause never taints verified statements in the same turn.
2. **Deterministic Numeric & Entity Guard:** Extracts numbers, percentages, currencies, and uppercase identifiers/acronyms (`99.95%`, `15-minute`, `AES-256-GCM`, `30 days`) and requires exact presence in the attributed source chunk alongside lexical token overlap (`minOverlapRatio >= 0.55`).
3. **Atomic Redis Lua Audit & Circuit-Breaker:** Records cumulative turns, grounded claims, quarantined claims, and consecutive hallucinated turns in a single Redis `EVAL` round-trip, tripping the pipeline breaker if consecutive drift exceeds `maxConsecutiveHallucinations`.
4. **Dual-Mode Storage:** Uses Upstash Redis (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) in production and automatically falls back to an in-memory Lua-compatible store (`memory-fallback`) for zero-config local execution and CI.

---

## 24-Worker Hallucination Quarantine Benchmark

Measured via `npm run bench` (`24` concurrent workers, `15` RAG turns per worker = `360` turns and `720` total claims evaluated under a `40%` injected hallucination turn rate):

| Metric | Unguarded RAG Baseline (`BYPASS`) | Vouch (`STRICT_QUARANTINE`) | Impact |
| :--- | :---: | :---: | :--- |
| **Total Claims Evaluated** | 720 | **720** | Identical 360-turn workload |
| **Grounded Claims Delivered** | 380 | **380** | 100% recall on valid facts |
| **Unverified Claims Quarantined** | 0 / 340 (`0.00%`) | **340 / 340 (`100.00%`)** | **100% hallucination block rate** |
| **Unverified Claims Leaked** | 340 / 720 (`47.22%`) | **0 / 720 (`0.00%`)** | **Zero fabricated claims leaked** |
| **End-to-End p50 Latency** | 36.38 ms | **30.89 ms** | Sub-31 ms median RTT |
| **End-to-End p95 Latency** | 75.51 ms | **43.21 ms** | -42.8% p95 tail latency |
| **End-to-End p99 Latency** | 102.93 ms | **45.41 ms** | -55.9% p99 tail latency |

---

## Project Structure

```text
vouch/
├── apps/
│   ├── proxy/                   # Nest.js Control Plane + Express.js Wire Plane
│   │   ├── src/
│   │   │   ├── control/         # Nest.js GroundingPolicyService & VouchControlModule
│   │   │   ├── data/            # Express.js wire router, 250ms SSE & static UI host
│   │   │   ├── grounding-store.ts  # Atomic Redis Lua audit & circuit-breaker
│   │   │   └── verifier-engine.ts  # Atomic claim splitter & span entailment engine
│   │   ├── test/vouch.test.ts   # Node test runner deterministic grounding suite (7 tests)
│   │   └── bench/run-bench.ts   # 24-worker concurrent hallucination benchmark
│   └── web/                     # Next.js 15 static export (Control Deck & Duel UI)
│       └── src/
│           ├── app/             # Landing page (/) & Claim Attribution Deck (/control-room)
│           └── components/      # Grounding parity beam, circuit schematic & claim ledger
├── .github/workflows/ci.yml     # GitHub Actions CI (typecheck, test, build, bench)
└── render.yaml                  # Render web service deployment blueprint
```

---

## Local Development & Verification

### Prerequisites
* Node.js `>= 20` (tested on Node `22`)
* npm `>= 10`

### Quick Start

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

Open **`http://localhost:4000/`** for the interactive 12-turn Hallucination Drift vs. Span Parity duel or **`http://localhost:4000/control-room`** for the live `250 ms` SSE Claim Attribution & Quarantine Deck.

---

## HTTP & Telemetry API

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

## Deploying to Render

This repository includes a `render.yaml` Blueprint for single-service deployment:

1. Push the repository to GitHub.
2. In the **Render Dashboard**, select **New + → Blueprint** and connect your `vouch` repository.
3. Render automatically runs `npm ci && npm run build`, starts the server with `npm start`, and monitors `/health`.
4. *(Optional)* Add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` under **Environment** to switch the Navbar badge from `LOCAL LUA` to `UPSTASH LUA`; leave unset to use the built-in in-memory Lua engine.