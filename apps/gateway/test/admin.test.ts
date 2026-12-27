import { describe, expect, it } from "vitest";
import { isPaused, makePauseHook, parseAdminAddresses } from "../src/admin";
import { usdToBaseUnits } from "../src/payments/x402";
import { AP2MandateWrapper, MPPProvider, ProviderNotLiveError } from "../src/payments/stubs";
import { validateProofInput, tokensMatch } from "../src/proofs";

function fakeDb(v: string | undefined): D1Database {
  return {
    prepare: () => ({ first: async () => (v === undefined ? null : { v }) }),
  } as unknown as D1Database;
}

function throwingDb(): D1Database {
  return {
    prepare: () => ({
      first: async () => {
        throw new Error("d1 unavailable");
      },
    }),
  } as unknown as D1Database;
}

describe("parseAdminAddresses", () => {
  it("splits, trims, lowercases, drops junk", () => {
    expect(
      parseAdminAddresses(
        " 0x2b6EDf7Da9216e187A332eD9aDCC6D808AA8a36d , not-an-address ,0x58912c0a3C9CC86990E326654506D3Db279B12Dc",
      ),
    ).toEqual([
      "0x2b6edf7da9216e187a332ed9adcc6d808aa8a36d",
      "0x58912c0a3c9cc86990e326654506d3db279b12dc",
    ]);
  });
  it("handles undefined/empty", () => {
    expect(parseAdminAddresses(undefined)).toEqual([]);
    expect(parseAdminAddresses("")).toEqual([]);
  });
});

describe("pause state", () => {
  it("isPaused reads the flag", async () => {
    expect(await isPaused(fakeDb("1"))).toBe(true);
    expect(await isPaused(fakeDb("0"))).toBe(false);
    expect(await isPaused(fakeDb(undefined))).toBe(false);
  });

  it("hook aborts when paused", async () => {
    const hook = makePauseHook(() => fakeDb("1"));
    const res = await hook({} as never);
    expect(res).toMatchObject({ abort: true, reason: "paused" });
  });

  it("hook passes when unpaused", async () => {
    const hook = makePauseHook(() => fakeDb("0"));
    expect(await hook({} as never)).toBeUndefined();
  });

  it("hook FAILS CLOSED on read error", async () => {
    const hook = makePauseHook(() => throwingDb());
    const res = await hook({} as never);
    expect(res).toMatchObject({ abort: true, reason: "pause_state_unavailable" });
  });

  it("hook FAILS CLOSED when the DB getter itself throws", async () => {
    const hook = makePauseHook(() => {
      throw new Error("no db bound");
    });
    const res = await hook({} as never);
    expect(res).toMatchObject({ abort: true, reason: "pause_state_unavailable" });
  });
});

describe("usdToBaseUnits", () => {
  it("converts exactly", () => {
    expect(usdToBaseUnits("0.001")).toBe("1000");
    expect(usdToBaseUnits("1")).toBe("1000000");
    expect(usdToBaseUnits("0.000001")).toBe("1");
    expect(usdToBaseUnits("12.34")).toBe("12340000");
  });
  it("rejects junk", () => {
    expect(() => usdToBaseUnits("1e5")).toThrow();
    expect(() => usdToBaseUnits("-1")).toThrow();
    expect(() => usdToBaseUnits("")).toThrow();
  });
});

describe("payment provider stubs", () => {
  it("ap2 and mpp throw not-live on every method", async () => {
    for (const p of [new AP2MandateWrapper(), new MPPProvider()]) {
      expect(() => p.quote("GET /v1/ping", "0.001")).toThrow(ProviderNotLiveError);
      expect(() => p.verify("hdr", {} as never)).toThrow(ProviderNotLiveError);
      expect(() => p.settle("hdr", {} as never)).toThrow(ProviderNotLiveError);
      expect(() => p.receipt({} as never, {} as never)).toThrow(ProviderNotLiveError);
    }
  });
});

describe("proof input validation", () => {
  const sha = "a".repeat(64);
  it("accepts minimal proof", () => {
    expect(validateProofInput({ sha256: sha, mime: "image/jpeg" }).ok).toBe(true);
  });
  it("uppercases tolerated, normalized to lowercase", () => {
    const res = validateProofInput({ sha256: "A".repeat(64), mime: "image/jpeg" });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.proof.sha256).toBe(sha);
  });
  it.each([
    ["short sha", { sha256: "abc", mime: "image/jpeg" }],
    ["bad mime", { sha256: sha, mime: "jpeg" }],
    ["bad gps", { sha256: sha, mime: "image/jpeg", gps: { lat: 91, lon: 0 } }],
  ])("rejects %s", (_l, body) => {
    expect(validateProofInput(body).ok).toBe(false);
  });
  it("tokensMatch compares correctly", async () => {
    expect(await tokensMatch("secret-a", "secret-a")).toBe(true);
    expect(await tokensMatch("secret-a", "secret-b")).toBe(false);
  });
});
