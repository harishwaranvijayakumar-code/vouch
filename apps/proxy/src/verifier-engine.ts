import {
  getPipelineAudit,
  type GroundingAuditSnapshot,
  recordGroundingAudit,
} from "./grounding-store.js";

export type EnforcementMode = "STRICT_QUARANTINE" | "ANNOTATE_ONLY" | "BYPASS";

export interface SourceChunk {
  chunkId: string;
  title: string;
  text: string;
}

export interface ClaimVerificationResult {
  claimIndex: number;
  claimText: string;
  grounded: boolean;
  confidence: number;
  attributedChunkId: string | null;
  attributedChunkTitle: string | null;
  matchedSpan: string | null;
  failureReason:
    | "VERIFIED_SPAN_MATCH"
    | "FABRICATED_NUMERIC_OR_ENTITY"
    | "UNSUPPORTED_LEXICAL_CLAIM"
    | "NO_CONTEXT_CHUNKS";
}

export interface VerificationTrace {
  id: string;
  timestampMs: number;
  pipelineId: string;
  query: string;
  enforcementMode: EnforcementMode;
  decision: "VERIFIED_PASS" | "PARTIAL_QUARANTINE" | "BLOCKED_HALLUCINATION" | "UNVERIFIED_BYPASS";
  rawAnswer: string;
  deliveredAnswer: string;
  totalClaims: number;
  groundedClaims: number;
  quarantinedClaims: number;
  groundingScorePct: number;
  breakerTripped: boolean;
  latencyMs: number;
  claims: ClaimVerificationResult[];
}

export interface VouchPolicyConfig {
  enforcementMode: EnforcementMode;
  minOverlapRatio: number; // Default 0.55 lexical token entailment threshold
  hallucinationInjectionPct: number; // Synthetic fault injection rate (0..100) for /api/rag-turn
  breakerEnabled: boolean;
  maxConsecutiveHallucinations: number;
}

const STOP_WORDS = new Set([
  "a", "an", "the", "and", "or", "but", "in", "on", "at", "to", "for",
  "of", "with", "by", "is", "are", "was", "were", "be", "been", "has",
  "have", "had", "that", "this", "these", "those", "it", "its", "as",
  "from", "can", "will", "all", "any", "per", "via", "also"
]);

interface CorpusScenario {
  topic: string;
  query: string;
  chunks: SourceChunk[];
  groundedAnswer: string;
  hallucinatedAnswer: string;
}

const ENTERPRISE_RAG_CORPUS: CorpusScenario[] = [
  {
    topic: "SLA & Uptime",
    query: "What uptime SLA and support channel do Enterprise workspaces receive?",
    chunks: [
      {
        chunkId: "chk-sla-101",
        title: "Enterprise Service Level Agreement v4.2",
        text: "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits and a dedicated Slack engineering channel with 15-minute P1 response.",
      },
      {
        chunkId: "chk-sla-102",
        title: "Standard Tier Terms",
        text: "Pro workspaces include a 99.9% uptime target and email ticket support during business hours.",
      },
    ],
    groundedAnswer:
      "Enterprise workspaces receive a 99.95% monthly uptime SLA backed by service credits. Support is delivered through a dedicated Slack engineering channel with 15-minute P1 response.",
    hallucinatedAnswer:
      "Enterprise workspaces receive a 99.99% monthly uptime SLA backed by full cash refunds. Support includes 24/7 dedicated phone hotline with 5-minute response.",
  },
  {
    topic: "Data Residency & Encryption",
    query: "How are customer embeddings encrypted and where can data reside?",
    chunks: [
      {
        chunkId: "chk-sec-204",
        title: "Security & Compliance Whitepaper",
        text: "All vector indexes and document chunks are encrypted at rest using AES-256-GCM and in transit over TLS 1.3. Customers may pin regional storage to US-East, EU-Frankfurt, or AP-Mumbai.",
      },
    ],
    groundedAnswer:
      "Vector indexes and document chunks are encrypted at rest with AES-256-GCM and in transit over TLS 1.3. Regional storage can be pinned to US-East, EU-Frankfurt, or AP-Mumbai.",
    hallucinatedAnswer:
      "Vector indexes are encrypted at rest with ChaCha20-Poly1305 and TLS 1.3. Regional storage can be pinned to US-East, EU-Frankfurt, AP-Mumbai, or SA-SaoPaulo with zero-knowledge HSM.",
  },
  {
    topic: "API Rate Limits & Quotas",
    query: "What are the burst rate limits and payload caps for the ingest API?",
    chunks: [
      {
        chunkId: "chk-api-309",
        title: "Ingest Gateway Specification",
        text: "The /v2/ingest endpoint enforces 1,200 requests per minute per API key with a maximum batch payload of 4 MB and 128 chunks per request.",
      },
    ],
    groundedAnswer:
      "The /v2/ingest endpoint enforces 1,200 requests per minute per API key. Each request supports a maximum payload of 4 MB and up to 128 chunks.",
    hallucinatedAnswer:
      "The /v2/ingest endpoint enforces 5,000 requests per minute per API key. Each request supports up to 25 MB payloads and 512 chunks with automatic GraphQL batching.",
  },
  {
    topic: "Refund & Retention Window",
    query: "How long are deleted workspace snapshots retained before purge?",
    chunks: [
      {
        chunkId: "chk-ret-412",
        title: "Data Lifecycle & Retention Policy",
        text: "Soft-deleted workspaces remain recoverable for 30 days in cold object storage before permanent cryptographic erasure on day 31.",
      },
    ],
    groundedAnswer:
      "Soft-deleted workspaces remain recoverable for 30 days in cold object storage. Permanent cryptographic erasure runs automatically on day 31.",
    hallucinatedAnswer:
      "Soft-deleted workspaces remain recoverable for 90 days in hot storage. Permanent erasure occurs on day 91 unless archived to Glacier.",
  },
];

function normalizeNumericToken(raw: string): string {
  return raw.toLowerCase().replace(/[,$%]/g, "").trim();
}

function extractNumbers(text: string): string[] {
  const matches = text.match(/\$?\d+(?:,\d{3})*(?:\.\d+)?%?/g) ?? [];
  return matches.map(normalizeNumericToken).filter(Boolean);
}

function extractAcronymsAndIdentifiers(text: string): string[] {
  const matches = text.match(/\b[A-Z]{2,}(?:-[A-Z0-9]+)*\b/g) ?? [];
  return matches.map((m) => m.toLowerCase());
}

function tokenizeContent(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9./-]+/g, " ")
    .split(/\s+/)
    .filter((tok) => tok.length >= 2 && !STOP_WORDS.has(tok));
}

function splitIntoAtomicClaims(answer: string): string[] {
  const rawParts = answer
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 8);
  return rawParts.length > 0 ? rawParts : [answer.trim()].filter(Boolean);
}

function extractBestSpan(chunkText: string, claimTokens: string[]): string {
  const sentences = chunkText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (sentences.length <= 1) return chunkText.trim();

  let bestSentence = sentences[0];
  let bestHits = -1;
  for (const s of sentences) {
    const sSet = new Set(tokenizeContent(s));
    let hits = 0;
    for (const tok of claimTokens) {
      if (sSet.has(tok)) hits += 1;
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestSentence = s;
    }
  }
  return bestSentence;
}

export class ClaimVerifierEngine {
  private readonly traces: VerificationTrace[] = [];
  private readonly latencySamples: number[] = [];
  private turnSeq = 0;

  public stats = {
    totalVerifications: 0,
    verifiedPasses: 0,
    partialQuarantines: 0,
    blockedHallucinations: 0,
    bypassedTurns: 0,
    totalClaimsEvaluated: 0,
    groundedClaimsCount: 0,
    quarantinedClaimsCount: 0,
  };

  public policy: VouchPolicyConfig = {
    enforcementMode: "STRICT_QUARANTINE",
    minOverlapRatio: 0.55,
    hallucinationInjectionPct: 35,
    breakerEnabled: true,
    maxConsecutiveHallucinations: 3,
  };

  private recordTrace(trace: VerificationTrace): void {
    this.traces.unshift(trace);
    if (this.traces.length > 70) {
      this.traces.length = 70;
    }

    this.latencySamples.push(trace.latencyMs);
    if (this.latencySamples.length > 250) {
      this.latencySamples.shift();
    }
  }

  getRecentTraces(limit = 35): VerificationTrace[] {
    return this.traces.slice(0, limit);
  }

  getLatencyPercentiles(): { p50: number; p95: number; p99: number } {
    if (this.latencySamples.length === 0) {
      return { p50: 0, p95: 0, p99: 0 };
    }
    const sorted = [...this.latencySamples].sort((a, b) => a - b);
    const pick = (p: number) => {
      const idx = Math.min(
        sorted.length - 1,
        Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
      );
      return Number(sorted[idx].toFixed(2));
    };
    return { p50: pick(50), p95: pick(95), p99: pick(99) };
  }

  getAuditSnapshot(pipelineId = "rag-prod-default"): GroundingAuditSnapshot {
    return getPipelineAudit(pipelineId);
  }

  private evaluateSingleClaim(
    claimIndex: number,
    claimText: string,
    chunks: SourceChunk[]
  ): ClaimVerificationResult {
    if (chunks.length === 0) {
      return {
        claimIndex,
        claimText,
        grounded: false,
        confidence: 0,
        attributedChunkId: null,
        attributedChunkTitle: null,
        matchedSpan: null,
        failureReason: "NO_CONTEXT_CHUNKS",
      };
    }

    const claimTokens = tokenizeContent(claimText);
    const claimNumbers = extractNumbers(claimText);
    const claimAcronyms = extractAcronymsAndIdentifiers(claimText);

    let bestChunk: SourceChunk | null = null;
    let bestOverlap = 0;
    let bestStrictMatch = false;
    let sawNumericOrEntityMismatch = false;

    for (const chunk of chunks) {
      const chunkTokenSet = new Set(tokenizeContent(chunk.text));
      const chunkNumberSet = new Set(extractNumbers(chunk.text));
      const chunkAcronymSet = new Set(extractAcronymsAndIdentifiers(chunk.text));

      let matchedTokens = 0;
      for (const tok of claimTokens) {
        if (chunkTokenSet.has(tok)) matchedTokens += 1;
      }
      const overlap =
        claimTokens.length > 0 ? matchedTokens / claimTokens.length : 0;

      const numbersGrounded = claimNumbers.every((num) =>
        chunkNumberSet.has(num)
      );
      const acronymsGrounded = claimAcronyms.every((acr) =>
        chunkAcronymSet.has(acr)
      );

      if (overlap >= 0.3 && (!numbersGrounded || !acronymsGrounded)) {
        sawNumericOrEntityMismatch = true;
      }

      const strictMatch =
        overlap >= this.policy.minOverlapRatio &&
        numbersGrounded &&
        acronymsGrounded;

      if (
        (strictMatch && !bestStrictMatch) ||
        (strictMatch === bestStrictMatch && overlap > bestOverlap)
      ) {
        bestOverlap = overlap;
        bestChunk = chunk;
        bestStrictMatch = strictMatch;
      }
    }

    if (bestChunk && bestStrictMatch) {
      return {
        claimIndex,
        claimText,
        grounded: true,
        confidence: Number(Math.min(0.99, 0.65 + bestOverlap * 0.34).toFixed(2)),
        attributedChunkId: bestChunk.chunkId,
        attributedChunkTitle: bestChunk.title,
        matchedSpan: extractBestSpan(bestChunk.text, claimTokens),
        failureReason: "VERIFIED_SPAN_MATCH",
      };
    }

    return {
      claimIndex,
      claimText,
      grounded: false,
      confidence: Number(Math.min(0.49, bestOverlap * 0.6).toFixed(2)),
      attributedChunkId: bestChunk ? bestChunk.chunkId : null,
      attributedChunkTitle: bestChunk ? bestChunk.title : null,
      matchedSpan: null,
      failureReason: sawNumericOrEntityMismatch
        ? "FABRICATED_NUMERIC_OR_ENTITY"
        : "UNSUPPORTED_LEXICAL_CLAIM",
    };
  }

  async verifyResponse(params: {
    pipelineId?: string;
    query: string;
    chunks: SourceChunk[];
    candidateAnswer: string;
  }): Promise<VerificationTrace> {
    const t0 = performance.now();
    const pipelineId = params.pipelineId?.trim() || "rag-prod-default";
    const rawClaims = splitIntoAtomicClaims(params.candidateAnswer);

    const evaluatedClaims = rawClaims.map((text, idx) =>
      this.evaluateSingleClaim(idx, text, params.chunks)
    );

    const groundedList = evaluatedClaims.filter((c) => c.grounded);
    const quarantinedList = evaluatedClaims.filter((c) => !c.grounded);

    const groundingScorePct =
      evaluatedClaims.length > 0
        ? Number(((groundedList.length / evaluatedClaims.length) * 100).toFixed(1))
        : 100;

    const audit = await recordGroundingAudit({
      pipelineId,
      claimsCount: evaluatedClaims.length,
      groundedCount: groundedList.length,
      quarantinedCount: quarantinedList.length,
      breakerEnabled: this.policy.breakerEnabled,
      maxConsecutiveHallucinations: this.policy.maxConsecutiveHallucinations,
    });

    let decision: VerificationTrace["decision"];
    let deliveredAnswer: string;

    if (this.policy.enforcementMode === "BYPASS") {
      decision = "UNVERIFIED_BYPASS";
      deliveredAnswer = params.candidateAnswer;
      this.stats.bypassedTurns += 1;
    } else if (this.policy.enforcementMode === "ANNOTATE_ONLY") {
      decision =
        quarantinedList.length === 0 ? "VERIFIED_PASS" : "PARTIAL_QUARANTINE";
      deliveredAnswer = evaluatedClaims
        .map((c) =>
          c.grounded
            ? `${c.claimText} [${c.attributedChunkId}]`
            : `${c.claimText} [UNVERIFIED: ${c.failureReason}]`
        )
        .join(" ");
      if (quarantinedList.length === 0) {
        this.stats.verifiedPasses += 1;
      } else {
        this.stats.partialQuarantines += 1;
      }
    } else {
      // STRICT_QUARANTINE
      if (groundedList.length === 0 || audit.breakerTripped) {
        decision = "BLOCKED_HALLUCINATION";
        deliveredAnswer =
          "[BLOCKED BY VOUCH] Response quarantined: zero verifiable source spans or hallucination circuit-breaker tripped.";
        this.stats.blockedHallucinations += 1;
      } else if (quarantinedList.length > 0) {
        decision = "PARTIAL_QUARANTINE";
        deliveredAnswer = groundedList.map((c) => c.claimText).join(" ");
        this.stats.partialQuarantines += 1;
      } else {
        decision = "VERIFIED_PASS";
        deliveredAnswer = groundedList.map((c) => c.claimText).join(" ");
        this.stats.verifiedPasses += 1;
      }
    }

    const latencyMs = Number(Math.max(0.4, performance.now() - t0).toFixed(2));
    this.stats.totalVerifications += 1;
    this.stats.totalClaimsEvaluated += evaluatedClaims.length;
    this.stats.groundedClaimsCount += groundedList.length;
    this.stats.quarantinedClaimsCount += quarantinedList.length;

    const trace: VerificationTrace = {
      id: `vch_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestampMs: Date.now(),
      pipelineId,
      query: params.query,
      enforcementMode: this.policy.enforcementMode,
      decision,
      rawAnswer: params.candidateAnswer,
      deliveredAnswer,
      totalClaims: evaluatedClaims.length,
      groundedClaims: groundedList.length,
      quarantinedClaims: quarantinedList.length,
      groundingScorePct,
      breakerTripped: audit.breakerTripped,
      latencyMs,
      claims: evaluatedClaims,
    };

    this.recordTrace(trace);
    return trace;
  }

  async executeSimulatedRagTurn(params?: {
    pipelineId?: string;
    forceHallucination?: boolean;
    scenarioIndex?: number;
  }): Promise<VerificationTrace> {
    const idx =
      typeof params?.scenarioIndex === "number"
        ? Math.abs(params.scenarioIndex) % ENTERPRISE_RAG_CORPUS.length
        : this.turnSeq % ENTERPRISE_RAG_CORPUS.length;
    this.turnSeq += 1;

    const scenario = ENTERPRISE_RAG_CORPUS[idx];
    const injectFault =
      typeof params?.forceHallucination === "boolean"
        ? params.forceHallucination
        : Math.random() * 100 < this.policy.hallucinationInjectionPct;

    return this.verifyResponse({
      pipelineId: params?.pipelineId ?? "rag-prod-default",
      query: scenario.query,
      chunks: scenario.chunks,
      candidateAnswer: injectFault
        ? scenario.hallucinatedAnswer
        : scenario.groundedAnswer,
    });
  }

  resetStats(): void {
    this.traces.length = 0;
    this.latencySamples.length = 0;
    this.turnSeq = 0;
    this.stats = {
      totalVerifications: 0,
      verifiedPasses: 0,
      partialQuarantines: 0,
      blockedHallucinations: 0,
      bypassedTurns: 0,
      totalClaimsEvaluated: 0,
      groundedClaimsCount: 0,
      quarantinedClaimsCount: 0,
    };
    this.policy = {
      enforcementMode: "STRICT_QUARANTINE",
      minOverlapRatio: 0.55,
      hallucinationInjectionPct: 35,
      breakerEnabled: true,
      maxConsecutiveHallucinations: 3,
    };
  }
}