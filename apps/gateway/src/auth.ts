import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { generateSiweNonce, parseSiweMessage, validateSiweMessage } from "viem/siwe";
import { verifyMessage } from "viem/utils";
import type { Address, Hex } from "viem";
import { CHAIN } from "@larper67/protocol";
import type { App } from "./types";
import { NONCE_TTL_MS, SESSION_COOKIE, SESSION_TTL_MS } from "./types";

export interface SiweVerifyInput {
  message: string;
  signature: string;
  /** the Host header the request arrived on — SIWE domain must match */
  expectedDomain: string;
  expectedChainId: number;
  now?: Date;
}

export type SiweVerifyResult =
  | { ok: true; address: string; nonce: string }
  | { ok: false; error: string };

/**
 * Pure SIWE verification (no DB): parse → field validation → offline EOA
 * signature recovery. NOTE: `verifyMessage` from viem/utils is EOA-only —
 * ERC-1271 contract wallets are NOT supported in stage 2A (documented gap;
 * upgrading means a publicClient.verifySiweMessage RPC call).
 */
export async function verifySiweLogin(input: SiweVerifyInput): Promise<SiweVerifyResult> {
  let fields;
  try {
    fields = parseSiweMessage(input.message);
  } catch {
    return { ok: false, error: "unparseable_siwe_message" };
  }
  if (!fields.address || !fields.nonce) return { ok: false, error: "missing_address_or_nonce" };
  if (fields.chainId !== input.expectedChainId) return { ok: false, error: "wrong_chain" };
  const valid = validateSiweMessage({
    message: fields,
    domain: input.expectedDomain,
    nonce: fields.nonce,
    time: input.now ?? new Date(),
  });
  if (!valid) return { ok: false, error: "invalid_siwe_fields" };
  let signatureOk = false;
  try {
    signatureOk = await verifyMessage({
      address: fields.address as Address,
      message: input.message,
      signature: input.signature as Hex,
    });
  } catch {
    return { ok: false, error: "malformed_signature" };
  }
  if (!signatureOk) return { ok: false, error: "bad_signature" };
  return { ok: true, address: fields.address.toLowerCase(), nonce: fields.nonce };
}

/** Reads the signed session cookie and hydrates c.var.address for downstream handlers. */
export const sessionMiddleware: MiddlewareHandler<App> = async (c, next) => {
  const secret = c.env.SESSION_SECRET;
  if (secret) {
    const sid = await getSignedCookie(c, secret, SESSION_COOKIE);
    if (typeof sid === "string" && sid.length > 0) {
      const row = await c.env.DB.prepare(
        `SELECT address, expires_at FROM sessions WHERE id = ?`,
      )
        .bind(sid)
        .first<{ address: string; expires_at: number }>();
      if (row && row.expires_at > Date.now()) {
        c.set("address", row.address);
        c.set("sessionId", sid);
      }
    }
  }
  await next();
};

export const requireAuth: MiddlewareHandler<App> = async (c, next) => {
  if (!c.get("address")) return c.json({ error: "auth_required" }, 401);
  await next();
};

export const authRoutes = new Hono<App>();

authRoutes.post("/nonce", async (c) => {
  const now = Date.now();
  const nonce = generateSiweNonce();
  await c.env.DB.prepare(`INSERT INTO nonces (nonce, created_at, expires_at) VALUES (?, ?, ?)`)
    .bind(nonce, now, now + NONCE_TTL_MS)
    .run();
  return c.json({ nonce, expiresAt: now + NONCE_TTL_MS, chainId: CHAIN.id });
});

authRoutes.post("/verify", async (c) => {
  const secret = c.env.SESSION_SECRET;
  if (!secret) return c.json({ error: "session_secret_unset" }, 503);
  let body: { message?: unknown; signature?: unknown };
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  if (typeof body.message !== "string" || typeof body.signature !== "string") {
    return c.json({ error: "message_and_signature_required" }, 400);
  }
  const now = Date.now();
  const result = await verifySiweLogin({
    message: body.message,
    signature: body.signature,
    expectedDomain: c.req.header("host") ?? "",
    expectedChainId: CHAIN.id,
    now: new Date(now),
  });
  if (!result.ok) return c.json({ error: result.error }, 401);

  // Single-use nonce: consume atomically; a DELETE that removes 0 rows means unknown/replayed.
  const consumed = await c.env.DB.prepare(`DELETE FROM nonces WHERE nonce = ? AND expires_at > ?`)
    .bind(result.nonce, now)
    .run();
  if ((consumed.meta.changes ?? 0) === 0) return c.json({ error: "invalid_or_expired_nonce" }, 401);

  const sid = crypto.randomUUID();
  const expiresAt = now + SESSION_TTL_MS;
  await c.env.DB.prepare(
    `INSERT INTO sessions (id, address, created_at, expires_at) VALUES (?, ?, ?, ?)`,
  )
    .bind(sid, result.address, now, expiresAt)
    .run();
  await setSignedCookie(c, SESSION_COOKIE, sid, secret, {
    httpOnly: true,
    sameSite: "Lax",
    secure: true,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return c.json({ ok: true, address: result.address, expiresAt });
});

authRoutes.post("/logout", async (c) => {
  const sid = c.get("sessionId");
  if (sid) await c.env.DB.prepare(`DELETE FROM sessions WHERE id = ?`).bind(sid).run();
  deleteCookie(c, SESSION_COOKIE, { path: "/" });
  return c.json({ ok: true });
});
