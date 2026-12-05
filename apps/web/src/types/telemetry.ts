export type EnforcementMode = "STRICT_QUARANTINE" | "ANNOTATE_ONLY" | "BYPASS";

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
  decision:
    | "VERIFIED_PASS"
    | "PARTIAL_QUARANTINE"
    | "BLOCKED_HALLUCINATION"
    | "UNVERIFIED_BYPASS";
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

export interface GroundingAuditSnapshot {
  pipelineId: string;
  totalTurns: number;
  totalClaims: number;
  groundedClaims: number;
  quarantinedClaims: number;
  groundingRatePct: number;
  consecutiveHallucinatedTurns: number;
  breakerTripped: boolean;
}

export interface VouchPolicyConfig {
  enforcementMode: EnforcementMode;
  minOverlapRatio: number;
  hallucinationInjectionPct: number;
  breakerEnabled: boolean;
  maxConsecutiveHallucinations: number;
}

export interface TelemetryPayload {
  timestamp: number;
  instanceId: string;
  storage: "upstash-redis" | "memory-fallback";
  audit: GroundingAuditSnapshot;
  latency: { p50: number; p95: number; p99: number };
  stats: {
    totalVerifications: number;
    verifiedPasses: number;
    partialQuarantines: number;
    blockedHallucinations: number;
    bypassedTurns: number;
    totalClaimsEvaluated: number;
    groundedClaimsCount: number;
    quarantinedClaimsCount: number;
  };
  policy: VouchPolicyConfig;
  workload: {
    rps: number;
    remainingSec: number;
  };
  traces: VerificationTrace[];
}

export const INITIAL_TELEMETRY: TelemetryPayload = {
  timestamp: 0,
  instanceId: "vouch-local-1",
  storage: "memory-fallback",
  audit: {
    pipelineId: "rag-prod-default",
    totalTurns: 0,
    totalClaims: 0,
    groundedClaims: 0,
    quarantinedClaims: 0,
    groundingRatePct: 100,
    consecutiveHallucinatedTurns: 0,
    breakerTripped: false,
  },
  latency: { p50: 0, p95: 0, p99: 0 },
  stats: {
    totalVerifications: 0,
    verifiedPasses: 0,
    partialQuarantines: 0,
    blockedHallucinations: 0,
    bypassedTurns: 0,
    totalClaimsEvaluated: 0,
    groundedClaimsCount: 0,
    quarantinedClaimsCount: 0,
  },
  policy: {
    enforcementMode: "STRICT_QUARANTINE",
    minOverlapRatio: 0.55,
    hallucinationInjectionPct: 35,
    breakerEnabled: true,
    maxConsecutiveHallucinations: 3,
  },
  workload: {
    rps: 0,
    remainingSec: 0,
  },
  traces: [],
};