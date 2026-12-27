import { Hono } from "hono";
import type { TaskKind } from "@larper67/protocol";
import type { App } from "./types";
import { insertEvent } from "./types";
import { requireAuth } from "./auth";

const TASK_KINDS: readonly TaskKind[] = ["digital", "physical"];

export interface TaskInput {
  title: string;
  description: string;
  priceUsd: string;
  kind: TaskKind;
}

export type TaskValidation = { ok: true; task: TaskInput } | { ok: false; errors: string[] };

/** Plain-check validation at the boundary — no zod crosses the seam. */
export function validateTaskInput(body: unknown): TaskValidation {
  const errors: string[] = [];
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const title = typeof b.title === "string" ? b.title.trim() : "";
  if (title.length < 1 || title.length > 200) errors.push("title: 1-200 chars required");
  const description = typeof b.description === "string" ? b.description : "";
  if (description.length > 2000) errors.push("description: max 2000 chars");
  const priceUsd = typeof b.priceUsd === "string" ? b.priceUsd.trim() : "";
  if (!/^\d{1,7}(\.\d{1,6})?$/.test(priceUsd) || Number(priceUsd) <= 0) {
    errors.push("priceUsd: positive decimal string, max 6 dp");
  }
  const kind = (b.kind ?? "digital") as TaskKind;
  if (!TASK_KINDS.includes(kind)) errors.push(`kind: one of ${TASK_KINDS.join("|")}`);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, task: { title, description, priceUsd, kind } };
}

function clampLimit(raw: string | undefined, fallback: number): number {
  const n = Number(raw ?? fallback);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), 100);
}

export const publicRoutes = new Hono<App>();

/** Poll feed: ?since=<event id>&limit= → { events, latest } (latest = next cursor). */
publicRoutes.get("/feed", async (c) => {
  const since = Math.max(0, Math.floor(Number(c.req.query("since") ?? 0) || 0));
  const limit = clampLimit(c.req.query("limit"), 50);
  const { results } = await c.env.DB.prepare(
    `SELECT id, type, payload, created_at FROM events WHERE id > ? ORDER BY id ASC LIMIT ?`,
  )
    .bind(since, limit)
    .all<{ id: number; type: string; payload: string; created_at: number }>();
  const events = results.map((r) => ({
    id: r.id,
    type: r.type,
    payload: JSON.parse(r.payload) as unknown,
    created_at: r.created_at,
  }));
  const last = events[events.length - 1];
  return c.json({ events, latest: last ? last.id : since });
});

publicRoutes.get("/agents", async (c) => {
  const limit = clampLimit(c.req.query("limit"), 100);
  const { results } = await c.env.DB.prepare(
    `SELECT id, name, address, kind, erc8004_token_id, registration_tx, created_at
     FROM agents ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  const agents = results.map((r) => ({
    id: r.id,
    name: r.name,
    address: r.address,
    kind: r.kind,
    erc8004TokenId: r.erc8004_token_id ?? undefined,
    registrationTx: r.registration_tx ?? undefined,
    createdAt: r.created_at,
  }));
  return c.json({ agents });
});

publicRoutes.get("/tasks", async (c) => {
  const limit = clampLimit(c.req.query("limit"), 50);
  const { results } = await c.env.DB.prepare(
    `SELECT id, title, description, price_usd, status, kind, created_by, claimed_by,
            receipt_id, proof_id, escrow_id, created_at, updated_at
     FROM tasks ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  const tasks = results.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    priceUsd: r.price_usd,
    status: r.status,
    kind: r.kind,
    createdBy: r.created_by,
    claimedBy: r.claimed_by ?? undefined,
    receiptId: r.receipt_id ?? undefined,
    proofId: r.proof_id ?? undefined,
    escrowId: r.escrow_id ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  return c.json({ tasks });
});

publicRoutes.post("/tasks", requireAuth, async (c) => {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const v = validateTaskInput(body);
  if (!v.ok) return c.json({ error: "validation_failed", details: v.errors }, 400);
  const now = Date.now();
  const task = {
    id: crypto.randomUUID(),
    title: v.task.title,
    description: v.task.description,
    priceUsd: v.task.priceUsd,
    status: "open" as const,
    kind: v.task.kind,
    createdBy: c.get("address") as string,
    createdAt: now,
    updatedAt: now,
  };
  await c.env.DB.prepare(
    `INSERT INTO tasks (id, title, description, price_usd, status, kind, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      task.id,
      task.title,
      task.description,
      task.priceUsd,
      task.status,
      task.kind,
      task.createdBy,
      now,
      now,
    )
    .run();
  await insertEvent(c.env.DB, "task_created", { type: "task_created", task }, now);
  return c.json({ ok: true, task }, 201);
});
