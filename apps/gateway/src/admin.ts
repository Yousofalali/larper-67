import { Hono } from "hono";
import type { Context } from "hono";
import type { BeforeSettleHook } from "@x402/core/server";
import type { App } from "./types";
import { insertEvent } from "./types";
import { requireAuth } from "./auth";

/** Comma-separated env var → normalized lowercase address list (junk entries dropped). */
export function parseAdminAddresses(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => /^0x[0-9a-f]{40}$/.test(s));
}

/** Throws on any D1 error — callers decide fail-open vs fail-closed explicitly. */
export async function isPaused(db: D1Database): Promise<boolean> {
  const row = await db
    .prepare(`SELECT v FROM admin_state WHERE k = 'paused'`)
    .first<{ v: string }>();
  return row?.v === "1";
}

/**
 * Kill-switch hook for x402ResourceServer.onBeforeSettle. FAIL CLOSED: if the
 * pause-state read errors, settlement is aborted just as if paused.
 */
export function makePauseHook(getDb: () => D1Database): BeforeSettleHook {
  return async () => {
    try {
      if (await isPaused(getDb())) {
        return { abort: true, reason: "paused", message: "gateway paused by admin kill-switch" };
      }
    } catch (err) {
      console.error("pause-state read failed — failing closed", err);
      return {
        abort: true,
        reason: "pause_state_unavailable",
        message: "pause state unreadable — failing closed",
      };
    }
  };
}

async function setPaused(c: Context<App>, paused: boolean) {
  const address = c.get("address") as string;
  const admins = parseAdminAddresses(c.env.ADMIN_ADDRESSES);
  if (!admins.includes(address)) return c.json({ error: "not_admin" }, 403);
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO admin_state (k, v, updated_at, updated_by) VALUES ('paused', ?, ?, ?)
     ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  )
    .bind(paused ? "1" : "0", now, address)
    .run();
  await insertEvent(c.env.DB, "pause_changed", { type: "pause_changed", paused, by: address }, now);
  return c.json({ ok: true, paused });
}

export const adminRoutes = new Hono<App>();
adminRoutes.use("*", requireAuth);
adminRoutes.post("/pause", (c) => setPaused(c, true));
adminRoutes.post("/unpause", (c) => setPaused(c, false));
