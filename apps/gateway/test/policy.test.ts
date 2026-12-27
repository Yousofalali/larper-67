import { describe, expect, it } from "vitest";
import { validatePolicyRule } from "../src/policies";
import { validateTaskInput } from "../src/public";

const AGENT = "agent-demo-1";
const GOOD = {
  maxPerTx: "1000",
  maxPerDay: "50000",
  allowedRecipients: null,
  allowedRoutes: null,
  activeHoursUtc: null,
  enabled: true,
};

describe("validatePolicyRule", () => {
  it("accepts a minimal valid rule", () => {
    const res = validatePolicyRule(AGENT, GOOD);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rule.agentId).toBe(AGENT);
      expect(res.rule.maxPerTx).toBe("1000");
      expect(res.rule.allowedRecipients).toBeNull();
    }
  });

  it("accepts full shape and lowercases recipients", () => {
    const res = validatePolicyRule(AGENT, {
      ...GOOD,
      allowedRecipients: ["0x58912C0A3C9CC86990E326654506D3DB279B12DC"],
      allowedRoutes: ["GET /v1/ping"],
      activeHoursUtc: { start: 8, end: 20 },
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rule.allowedRecipients).toEqual(["0x58912c0a3c9cc86990e326654506d3db279b12dc"]);
      expect(res.rule.activeHoursUtc).toEqual({ start: 8, end: 20 });
    }
  });

  it.each([
    ["maxPerTx not base units", { ...GOOD, maxPerTx: "1.5" }],
    ["maxPerTx negative", { ...GOOD, maxPerTx: "-1" }],
    ["recipients bad address", { ...GOOD, allowedRecipients: ["nope"] }],
    ["recipients not array/null", { ...GOOD, allowedRecipients: "0x1234" }],
    ["hours out of range", { ...GOOD, activeHoursUtc: { start: 25, end: 3 } }],
    ["hours equal", { ...GOOD, activeHoursUtc: { start: 5, end: 5 } }],
    ["enabled missing", { ...GOOD, enabled: undefined }],
    ["empty body", {}],
  ])("rejects %s", (_label, body) => {
    expect(validatePolicyRule(AGENT, body).ok).toBe(false);
  });
});

describe("validateTaskInput", () => {
  it("accepts a valid task and defaults kind/description", () => {
    const res = validateTaskInput({ title: "photograph the sign", priceUsd: "0.05" });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.task.kind).toBe("digital");
      expect(res.task.description).toBe("");
    }
  });

  it.each([
    ["missing title", { priceUsd: "0.05" }],
    ["zero price", { title: "t", priceUsd: "0" }],
    ["negative price", { title: "t", priceUsd: "-1" }],
    ["price not string", { title: "t", priceUsd: 0.05 }],
    ["bad kind", { title: "t", priceUsd: "0.05", kind: "quantum" }],
    ["title too long", { title: "x".repeat(201), priceUsd: "0.05" }],
  ])("rejects %s", (_label, body) => {
    expect(validateTaskInput(body).ok).toBe(false);
  });
});
