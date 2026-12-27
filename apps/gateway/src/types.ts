export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  /** Present once wrangler.jsonc "assets" config is deployed; optional so dev without dist still typechecks. */
  ASSETS?: Fetcher;
  PAYMENT_NETWORK: string;
  FACILITATOR_URL: string;
  USDC_ADDRESS: string;
  PAY_TO_ADDRESS: string;
  ERC8004_IDENTITY: string;
  ERC8004_REPUTATION: string;
  /** Comma-separated 0x addresses allowed to hit /v1/admin/* (default: deployer + payTo). */
  ADMIN_ADDRESSES?: string;
  /** wrangler secret — signs session cookies. Auth routes 503 until set. */
  SESSION_SECRET?: string;
  /** wrangler secret — shared token for POST /v1/proofs/:taskId (bridge worker). */
  BRIDGE_TOKEN?: string;
}

export type App = {
  Bindings: Env;
  Variables: {
    /** lowercase 0x address of the SIWE-authenticated session, set by sessionMiddleware */
    address?: string;
    /** session row id, set by sessionMiddleware (used by logout) */
    sessionId?: string;
  };
};

export const SESSION_COOKIE = "l67_session";
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export const NONCE_TTL_MS = 10 * 60 * 1000;

/** Append a ProtocolEvent row. Payload must be the full JSON-serializable event object. */
export async function insertEvent(
  db: D1Database,
  type: string,
  payload: Record<string, unknown>,
  now: number,
): Promise<void> {
  await db
    .prepare(`INSERT INTO events (type, payload, created_at) VALUES (?, ?, ?)`)
    .bind(type, JSON.stringify(payload), now)
    .run();
}
