import { Hono } from "hono";
import type { PolicyRule } from "@larper67/protocol";
import type { App } from "./types";
import { requireAuth } from "./auth";

export type PolicyValidation =
  | { ok: true; rule: PolicyRule }
  | { ok: false; errors: string[] };

const ADDR_RE = /^0x[0-9a-fA-F]{40}$/;
const BASE_UNITS_RE = /^\d{1,30}$/;

/**
 * Plain-check validation of the protocol PolicyRule shape (no zod across the
 * seam). Amounts are USDC base-unit strings; hours are UTC [start, end).
 */
export function validatePolicyRule(agentId: string, body: unknown): PolicyValidation {
  const errors: string[] = [];
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;

  if (typeof agentId !== "string" || agentId.length < 1 || agentId.length > 128) {
    errors.push("agentId: 1-128 chars required");
  }
  for (const key of ["maxPerTx", "maxPerDay"] as const) {
    if (typeof b[key] !== "string" || !BASE_UNITS_RE.test(b[key] as string)) {
      errors.push(`${key}: base-unit integer string required`);
    }
  }
  const recipients = b.allowedRecipients;
  if (
    recipients !== null &&
    !(Array.isArray(recipients) && recipients.every((r) => typeof r === "string" && ADDR_RE.test(r)))
  ) {
    errors.push("allowedRecipients: null or array of 0x addresses");
  }
  const routes = b.allowedRoutes;
  if (
    routes !== null &&
    !(Array.isArray(routes) && routes.every((r) => typeof r === "string" && r.length > 0 && r.length <= 200))
  ) {
    errors.push("allowedRoutes: null or array of non-empty route strings");
  }
  const hours = b.activeHoursUtc;
  if (hours !== null) {
    const h = (typeof hours === "object" && hours !== null ? hours : {}) as Record<string, unknown>;
    const okHours =
      typeof h.start === "number" &&
      typeof h.end === "number" &&
      Number.isInteger(h.start) &&
      Number.isInteger(h.end) &&
      h.start >= 0 &&
      h.start <= 23 &&
      h.end >= 1 &&
      h.end <= 24 &&
      h.start !== h.end;
    if (!okHours) errors.push("activeHoursUtc: null or { start: 0-23, end: 1-24, start != end }");
  }
  if (typeof b.enabled !== "boolean") errors.push("enabled: boolean required");
  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    rule: {
      agentId,
      maxPerTx: b.maxPerTx as string,
      maxPerDay: b.maxPerDay as string,
      allowedRecipients:
        b.allowedRecipients === null
          ? null
          : (b.allowedRecipients as string[]).map((r) => r.toLowerCase()),
      allowedRoutes: b.allowedRoutes === null ? null : (b.allowedRoutes as string[]),
      activeHoursUtc:
        b.activeHoursUtc === null
          ? null
          : {
              start: (b.activeHoursUtc as { start: number }).start,
              end: (b.activeHoursUtc as { end: number }).end,
            },
      enabled: b.enabled as boolean,
      updatedAt: Date.now(),
    },
  };
}

interface PolicyRow {
  agent_id: string;
  max_per_tx: string;
  max_per_day: string;
  allowed_recipients: string | null;
  allowed_routes: string | null;
  active_hours: string | null;
  enabled: number;
  updated_at: number;
}

function rowToRule(row: PolicyRow): PolicyRule {
  return {
    agentId: row.agent_id,
    maxPerTx: row.max_per_tx,
    maxPerDay: row.max_per_day,
    allowedRecipients: row.allowed_recipients ? (JSON.parse(row.allowed_recipients) as string[]) : null,
    allowedRoutes: row.allowed_routes ? (JSON.parse(row.allowed_routes) as string[]) : null,
    activeHoursUtc: row.active_hours
      ? (JSON.parse(row.active_hours) as { start: number; end: number })
      : null,
    enabled: row.enabled === 1,
    updatedAt: row.updated_at,
  };
}

export const policyRoutes = new Hono<App>();
policyRoutes.use("*", requireAuth);

policyRoutes.get("/:agentId", async (c) => {
  const row = await c.env.DB.prepare(`SELECT * FROM policy_rules WHERE agent_id = ?`)
    .bind(c.req.param("agentId"))
    .first<PolicyRow>();
  if (!row) return c.json({ error: "policy_not_found" }, 404);
  return c.json({ policy: rowToRule(row) });
});

policyRoutes.put("/:agentId", async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const v = validatePolicyRule(c.req.param("agentId"), body);
  if (!v.ok) return c.json({ error: "validation_failed", details: v.errors }, 400);
  const r = v.rule;
  await c.env.DB.prepare(
    `INSERT INTO policy_rules (agent_id, max_per_tx, max_per_day, allowed_recipients, allowed_routes, active_hours, enabled, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(agent_id) DO UPDATE SET
       max_per_tx = excluded.max_per_tx, max_per_day = excluded.max_per_day,
       allowed_recipients = excluded.allowed_recipients, allowed_routes = excluded.allowed_routes,
       active_hours = excluded.active_hours, enabled = excluded.enabled, updated_at = excluded.updated_at`,
  )
    .bind(
      r.agentId,
      r.maxPerTx,
      r.maxPerDay,
      r.allowedRecipients ? JSON.stringify(r.allowedRecipients) : null,
      r.allowedRoutes ? JSON.stringify(r.allowedRoutes) : null,
      r.activeHoursUtc ? JSON.stringify(r.activeHoursUtc) : null,
      r.enabled ? 1 : 0,
      r.updatedAt,
    )
    .run();
  return c.json({ ok: true, policy: r });
});
