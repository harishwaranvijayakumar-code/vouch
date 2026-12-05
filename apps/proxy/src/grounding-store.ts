import { Redis } from "@upstash/redis";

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

const AUDIT_HASH_PREFIX = "vouch:audit:";
const AUDIT_TTL_SEC = 900;

// Atomic Redis Lua Script: updates cumulative claim grounding counters, tracks
// consecutive hallucinated turns, and trips the pipeline hallucination breaker.
const RECORD_GROUNDING_AUDIT_LUA = `
local auditKey = KEYS[1]

local claimsCount = tonumber(ARGV[1])
local groundedCount = tonumber(ARGV[2])
local quarantinedCount = tonumber(ARGV[3])
local breakerEnabled = tonumber(ARGV[4])
local maxConsecutive = tonumber(ARGV[5])
local ttl = tonumber(ARGV[6])

local totalTurns = redis.call("HINCRBY", auditKey, "totalTurns", 1)
local totalClaims = redis.call("HINCRBY", auditKey, "totalClaims", claimsCount)
local groundedClaims = redis.call("HINCRBY", auditKey, "groundedClaims", groundedCount)
local quarantinedClaims = redis.call("HINCRBY", auditKey, "quarantinedClaims", quarantinedCount)

local consec = tonumber(redis.call("HGET", auditKey, "consecutiveHallucinatedTurns") or "0")
if quarantinedCount > 0 then
  consec = consec + 1
else
  consec = 0
end
redis.call("HSET", auditKey, "consecutiveHallucinatedTurns", tostring(consec))

local tripped = 0
if breakerEnabled == 1 and consec >= maxConsecutive then
  tripped = 1
end
redis.call("HSET", auditKey, "breakerTripped", tostring(tripped))
redis.call("EXPIRE", auditKey, ttl)

return {
  tostring(totalTurns),
  tostring(totalClaims),
  tostring(groundedClaims),
  tostring(quarantinedClaims),
  tostring(consec),
  tostring(tripped)
}
`;

let redisClient: Redis | null = null;
let storageMode: "upstash-redis" | "memory-fallback" = "memory-fallback";

const memAuditMap = new Map<string, GroundingAuditSnapshot>();

export function initGroundingStore(): "upstash-redis" | "memory-fallback" {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (url && token) {
    redisClient = new Redis({ url, token });
    storageMode = "upstash-redis";
  } else {
    redisClient = null;
    storageMode = "memory-fallback";
  }
  return storageMode;
}

export function getStorageMode(): "upstash-redis" | "memory-fallback" {
  return storageMode;
}

export async function pingRedis(): Promise<{ ok: boolean; latencyMs: number }> {
  if (!redisClient) {
    return { ok: true, latencyMs: 0 };
  }
  const t0 = performance.now();
  await redisClient.ping();
  return { ok: true, latencyMs: Math.round(performance.now() - t0) };
}

function computeRatePct(grounded: number, total: number): number {
  if (total <= 0) return 100;
  return Number(((grounded / total) * 100).toFixed(2));
}

export async function recordGroundingAudit(params: {
  pipelineId: string;
  claimsCount: number;
  groundedCount: number;
  quarantinedCount: number;
  breakerEnabled: boolean;
  maxConsecutiveHallucinations: number;
}): Promise<GroundingAuditSnapshot> {
  if (redisClient) {
    const res = (await redisClient.eval(
      RECORD_GROUNDING_AUDIT_LUA,
      [`${AUDIT_HASH_PREFIX}${params.pipelineId}`],
      [
        String(params.claimsCount),
        String(params.groundedCount),
        String(params.quarantinedCount),
        params.breakerEnabled ? "1" : "0",
        String(params.maxConsecutiveHallucinations),
        String(AUDIT_TTL_SEC),
      ]
    )) as [string, string, string, string, string, string];

    const totalTurns = Number(res[0]);
    const totalClaims = Number(res[1]);
    const groundedClaims = Number(res[2]);
    const quarantinedClaims = Number(res[3]);
    const consecutiveHallucinatedTurns = Number(res[4]);
    const breakerTripped = res[5] === "1";

    const snap: GroundingAuditSnapshot = {
      pipelineId: params.pipelineId,
      totalTurns,
      totalClaims,
      groundedClaims,
      quarantinedClaims,
      groundingRatePct: computeRatePct(groundedClaims, totalClaims),
      consecutiveHallucinatedTurns,
      breakerTripped,
    };
    memAuditMap.set(params.pipelineId, snap);
    return snap;
  }

  const prev = memAuditMap.get(params.pipelineId) ?? {
    pipelineId: params.pipelineId,
    totalTurns: 0,
    totalClaims: 0,
    groundedClaims: 0,
    quarantinedClaims: 0,
    groundingRatePct: 100,
    consecutiveHallucinatedTurns: 0,
    breakerTripped: false,
  };

  const totalTurns = prev.totalTurns + 1;
  const totalClaims = prev.totalClaims + params.claimsCount;
  const groundedClaims = prev.groundedClaims + params.groundedCount;
  const quarantinedClaims = prev.quarantinedClaims + params.quarantinedCount;
  const consecutiveHallucinatedTurns =
    params.quarantinedCount > 0 ? prev.consecutiveHallucinatedTurns + 1 : 0;
  const breakerTripped =
    params.breakerEnabled &&
    consecutiveHallucinatedTurns >= params.maxConsecutiveHallucinations;

  const snap: GroundingAuditSnapshot = {
    pipelineId: params.pipelineId,
    totalTurns,
    totalClaims,
    groundedClaims,
    quarantinedClaims,
    groundingRatePct: computeRatePct(groundedClaims, totalClaims),
    consecutiveHallucinatedTurns,
    breakerTripped,
  };

  memAuditMap.set(params.pipelineId, snap);
  return snap;
}

export function getPipelineAudit(pipelineId = "rag-prod-default"): GroundingAuditSnapshot {
  return (
    memAuditMap.get(pipelineId) ?? {
      pipelineId,
      totalTurns: 0,
      totalClaims: 0,
      groundedClaims: 0,
      quarantinedClaims: 0,
      groundingRatePct: 100,
      consecutiveHallucinatedTurns: 0,
      breakerTripped: false,
    }
  );
}

export async function resetGroundingStore(): Promise<void> {
  memAuditMap.clear();

  if (redisClient) {
    const keys = await redisClient.keys("vouch:*");
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  }
}