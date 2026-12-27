import { Hono } from "hono";
import type { MiddlewareHandler } from "hono";
import type { Network } from "@x402/hono";
import { decodePaymentResponseHeader } from "@x402/core/http";
import { PING_PRICE_USD, USDC_DECIMALS } from "@larper67/protocol";
import type { App, Env } from "./types";
import { X402Provider } from "./payments/x402";
import { authRoutes, sessionMiddleware } from "./auth";
import { adminRoutes, isPaused, makePauseHook } from "./admin";
import { publicRoutes } from "./public";
import { policyRoutes } from "./policies";
import { proofRoutes } from "./proofs";

export type { Env } from "./types";

const PING_PRICE_BASE_UNITS = String(Math.round(Number(PING_PRICE_USD) * 10 ** USDC_DECIMALS));

// Payment layer is env-derived but env vars are isolate-stable, so build once per
// isolate. The pause hook reads D1 per-settle through hookDb, which every paid
// request re-binds before invoking the middleware (bindings are isolate-stable too;
// the indirection keeps the hook on the request's own env object).
let paidPing: MiddlewareHandler | undefined;
let hookDb: D1Database | undefined;

function paymentLayer(env: Env): MiddlewareHandler {
  if (!paidPing) {
    const provider = new X402Provider({
      facilitatorUrl: env.FACILITATOR_URL,
      network: env.PAYMENT_NETWORK as Network,
      payTo: env.PAY_TO_ADDRESS,
      asset: env.USDC_ADDRESS,
    }).onBeforeSettle(
      makePauseHook(() => {
        if (!hookDb) throw new Error("pause hook invoked before DB bound"); // fail closed upstream
        return hookDb;
      }),
    );
    paidPing = provider.middleware({
      "GET /v1/ping": {
        accepts: {
          scheme: "exact",
          payTo: env.PAY_TO_ADDRESS,
          price: `$${PING_PRICE_USD}`,
          network: env.PAYMENT_NETWORK as Network,
        },
        description: "larper67 paid ping — machines paying machines, live on Base Sepolia",
      },
    });
  }
  return paidPing;
}

/**
 * Receipt ledger: outermost middleware on paid routes. After the payment
 * middleware settles, it exposes the settlement in the PAYMENT-RESPONSE
 * header — decode it per-request and persist with the request's own env.
 */
const receiptLedger: MiddlewareHandler<App> = async (c, next) => {
  await next();
  const header =
    c.res.headers.get("PAYMENT-RESPONSE") ?? c.res.headers.get("X-PAYMENT-RESPONSE");
  if (!header) return;
  try {
    const settle = decodePaymentResponseHeader(header);
    if (!settle.success || !settle.transaction) return;
    const now = Date.now();
    const id = crypto.randomUUID();
    const route = `${c.req.method} ${new URL(c.req.url).pathname}`;
    c.executionCtx.waitUntil(
      (async () => {
        await c.env.DB.prepare(
          `INSERT INTO receipts (id, kind, payer, pay_to, asset, amount, network, tx_hash, route, status, created_at, settled_at)
           VALUES (?, 'x402', ?, ?, ?, ?, ?, ?, ?, 'settled', ?, ?)`,
        )
          .bind(
            id,
            settle.payer ?? "unknown",
            c.env.PAY_TO_ADDRESS,
            c.env.USDC_ADDRESS,
            settle.amount ?? PING_PRICE_BASE_UNITS,
            settle.network ?? c.env.PAYMENT_NETWORK,
            settle.transaction,
            route,
            now,
            now,
          )
          .run();
        await c.env.DB.prepare(
          `INSERT INTO events (type, payload, created_at) VALUES ('receipt_settled', ?, ?)`,
        )
          .bind(
            JSON.stringify({
              type: "receipt_settled",
              receipt: {
                id,
                kind: "x402",
                payer: settle.payer ?? "unknown",
                payTo: c.env.PAY_TO_ADDRESS,
                asset: c.env.USDC_ADDRESS,
                amount: settle.amount ?? PING_PRICE_BASE_UNITS,
                network: settle.network ?? c.env.PAYMENT_NETWORK,
                txHash: settle.transaction,
                route,
                status: "settled",
                createdAt: now,
                settledAt: now,
              },
            }),
            now,
          )
          .run();
      })().catch((err) => console.error("receipt ledger write failed", err)),
    );
  } catch (err) {
    console.error("receipt ledger decode failed", err);
  }
};

const app = new Hono<App>();

app.get("/healthz", async (c) => {
  let paused = true; // fail closed in reporting too
  let pauseState = "error_fail_closed";
  try {
    paused = await isPaused(c.env.DB);
    pauseState = "ok";
  } catch (err) {
    console.error("healthz pause-state read failed", err);
  }
  return c.json({
    ok: true,
    service: "larper67-gateway",
    network: c.env.PAYMENT_NETWORK,
    facilitator: c.env.FACILITATOR_URL,
    paused,
    pauseState,
    now: Date.now(),
  });
});

// In production the ASSETS layer serves the console SPA at "/" before the worker
// runs; this JSON only answers when no index.html asset exists (bare dev).
app.get("/", (c) =>
  c.json({
    name: "larper67",
    testnet: true,
    network: c.env.PAYMENT_NETWORK,
    paid_routes: ["GET /v1/ping"],
    health: "/healthz",
    receipts: "/v1/receipts",
    feed: "/v1/feed",
  }),
);

// Session hydration for everything under /v1 (public routes just ignore it).
app.use("/v1/*", sessionMiddleware);

app.get("/v1/receipts", async (c) => {
  const limit = Math.min(Number(c.req.query("limit") ?? 20), 100);
  const { results } = await c.env.DB.prepare(
    `SELECT id, payer, pay_to, asset, amount, network, tx_hash, route, status, created_at, settled_at
     FROM receipts ORDER BY created_at DESC LIMIT ?`,
  )
    .bind(limit)
    .all();
  return c.json({ receipts: results, explorer: "https://sepolia.basescan.org/tx/" });
});

app.use("/v1/ping", receiptLedger);
app.use("/v1/ping", (c, next) => {
  hookDb = c.env.DB;
  return paymentLayer(c.env)(c, next);
});
app.get("/v1/ping", (c) =>
  c.json({ pong: true, network: c.env.PAYMENT_NETWORK, at: Date.now() }),
);

app.route("/v1/auth", authRoutes);
app.route("/v1/admin", adminRoutes);
app.route("/v1/policies", policyRoutes);
app.route("/v1/proofs", proofRoutes);
app.route("/v1", publicRoutes);

// SPA fallback: unknown non-API paths defer to the assets layer, whose
// not_found_handling=single-page-application rewrites to /index.html.
app.notFound(async (c) => {
  const path = new URL(c.req.url).pathname;
  if (!path.startsWith("/v1/") && path !== "/healthz" && c.env.ASSETS) {
    return c.env.ASSETS.fetch(c.req.raw);
  }
  return c.json({ error: "not_found" }, 404);
});

export default app;
