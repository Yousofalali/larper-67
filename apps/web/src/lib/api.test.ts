import { describe, expect, it } from "vitest";
import { createApiClient } from "./api";

// Hits the LIVE deployed gateway directly (no vite dev proxy in vitest) —
// this is the same data-layer module the Ledger view polls every 5s.
const GATEWAY_ORIGIN = "https://larper67-gateway.v-f91.workers.dev";
const liveApi = createApiClient({ baseUrl: GATEWAY_ORIGIN });

describe("live gateway data layer (apps/web/src/lib/api.ts)", () => {
  it("parses GET /healthz from the deployed gateway", async () => {
    const res = await liveApi.getHealthz();
    expect(res.ok).toBe(true);
    expect(res.service).toBe("larper67-gateway");
    expect(res.network).toBe("eip155:84532");
    expect(typeof res.now).toBe("number");
  }, 15_000);

  it("parses GET /v1/receipts from the deployed gateway", async () => {
    const res = await liveApi.getReceipts({ limit: 5 });
    expect(Array.isArray(res.receipts)).toBe(true);
    expect(typeof res.explorer).toBe("string");
    expect(res.explorer).toContain("sepolia.basescan.org");
    for (const r of res.receipts) {
      expect(typeof r.id).toBe("string");
      expect(typeof r.amount).toBe("string");
    }
  }, 15_000);

  it("parses GET /v1/agents from the deployed gateway", async () => {
    const res = await liveApi.getAgents();
    expect(Array.isArray(res.agents)).toBe(true);
  }, 15_000);
});
