import "reflect-metadata";
import { Injectable, Module } from "@nestjs/common";
import type {
  ClaimVerifierEngine,
  EnforcementMode,
} from "../verifier-engine.js";

export interface VouchPolicyUpdateDto {
  enforcementMode?: EnforcementMode;
  minOverlapRatio?: number;
  hallucinationInjectionPct?: number;
  breakerEnabled?: boolean;
  maxConsecutiveHallucinations?: number;
}

@Injectable()
export class GroundingPolicyService {
  private engine!: ClaimVerifierEngine;

  bindEngine(engine: ClaimVerifierEngine): void {
    this.engine = engine;
  }

  applyPolicy(dto: VouchPolicyUpdateDto) {
    if (!this.engine) {
      throw new Error("ClaimVerifierEngine not bound to GroundingPolicyService");
    }

    if (
      dto.enforcementMode === "STRICT_QUARANTINE" ||
      dto.enforcementMode === "ANNOTATE_ONLY" ||
      dto.enforcementMode === "BYPASS"
    ) {
      this.engine.policy.enforcementMode = dto.enforcementMode;
    }

    if (typeof dto.minOverlapRatio === "number") {
      this.engine.policy.minOverlapRatio = Math.min(
        0.95,
        Math.max(0.2, Number(dto.minOverlapRatio.toFixed(2)))
      );
    }

    if (typeof dto.hallucinationInjectionPct === "number") {
      this.engine.policy.hallucinationInjectionPct = Math.min(
        100,
        Math.max(0, Math.round(dto.hallucinationInjectionPct))
      );
    }

    if (typeof dto.breakerEnabled === "boolean") {
      this.engine.policy.breakerEnabled = dto.breakerEnabled;
    }

    if (typeof dto.maxConsecutiveHallucinations === "number") {
      this.engine.policy.maxConsecutiveHallucinations = Math.min(
        20,
        Math.max(1, Math.floor(dto.maxConsecutiveHallucinations))
      );
    }

    return {
      ok: true,
      policy: this.engine.policy,
      audit: this.engine.getAuditSnapshot(),
    };
  }
}

@Module({
  providers: [GroundingPolicyService],
  exports: [GroundingPolicyService],
})
export class VouchControlModule {}