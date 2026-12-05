import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import {
  GroundingPolicyService,
  VouchControlModule,
} from "./control/policy.module.js";
import { createWireApp } from "./data/wire-router.js";
import { initGroundingStore } from "./grounding-store.js";
import { ClaimVerifierEngine } from "./verifier-engine.js";

const PORT = Number(process.env.PORT ?? 4000);
const INSTANCE_ID = process.env.INSTANCE_ID ?? `vouch-${PORT}`;

async function bootstrap() {
  const storageMode = initGroundingStore();
  const engine = new ClaimVerifierEngine();

  // Initialize Nest.js control plane context
  const nestCtx = await NestFactory.createApplicationContext(
    VouchControlModule,
    { logger: false }
  );
  const policyService = nestCtx.get(GroundingPolicyService);
  policyService.bindEngine(engine);

  const wireApp = createWireApp({
    instanceId: INSTANCE_ID,
    engine,
    policyService,
  });

  wireApp.listen(PORT, () => {
    console.log(
      `Vouch [${INSTANCE_ID}] (Nest.js Control + Express Wire) listening on http://localhost:${PORT} (${storageMode})`
    );
  });
}

void bootstrap();