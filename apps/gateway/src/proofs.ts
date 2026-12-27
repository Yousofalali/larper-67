import { Hono } from "hono";
import type { App } from "./types";
import { insertEvent } from "./types";

const SHA256_RE = /^[0-9a-f]{64}$/;
const MIME_RE = /^[\w.+-]+\/[\w.+-]+$/;

export interface ProofInput {
  sha256: string;
  mime: string;
  note?: string;
  gps?: { lat: number; lon: number };
  dataBase64?: string;
}

export type ProofValidation = { ok: true; proof: ProofInput } | { ok: false; errors: string[] };

export function validateProofInput(body: unknown): ProofValidation {
  const errors: string[] = [];
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const sha256 = typeof b.sha256 === "string" ? b.sha256.toLowerCase() : "";
  if (!SHA256_RE.test(sha256)) errors.push("sha256: 64-char hex required");
  const mime = typeof b.mime === "string" ? b.mime : "";
  if (!MIME_RE.test(mime)) errors.push("mime: type/subtype required");
  if (b.note !== undefined && (typeof b.note !== "string" || b.note.length > 2000)) {
    errors.push("note: string max 2000 chars");
  }
  let gps: { lat: number; lon: number } | undefined;
  if (b.gps !== undefined) {
    const g = (typeof b.gps === "object" && b.gps !== null ? b.gps : {}) as Record<string, unknown>;
    if (
      typeof g.lat !== "number" ||
      typeof g.lon !== "number" ||
      Math.abs(g.lat) > 90 ||
      Math.abs(g.lon) > 180
    ) {
      errors.push("gps: { lat: -90..90, lon: -180..180 }");
    } else {
      gps = { lat: g.lat, lon: g.lon };
    }
  }
  if (b.dataBase64 !== undefined && typeof b.dataBase64 !== "string") {
    errors.push("dataBase64: base64 string");
  }
  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    proof: {
      sha256,
      mime,
      note: b.note as string | undefined,
      gps,
      dataBase64: b.dataBase64 as string | undefined,
    },
  };
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
  return [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

/** Constant-time-ish token check: compare SHA-256 digests, not raw strings. */
export async function tokensMatch(presented: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    sha256Hex(enc.encode(presented)),
    sha256Hex(enc.encode(expected)),
  ]);
  return a === b;
}

export const proofRoutes = new Hono<App>();

/**
 * Bridge-service intake (stage-3 seam, landed early for the bridge lane).
 * Auth: X-Bridge-Token header must equal the BRIDGE_TOKEN secret — interim
 * scheme until the bridge worker gets a service-binding; documented in ENV note.
 */
proofRoutes.post("/:taskId", async (c) => {
  const expected = c.env.BRIDGE_TOKEN;
  if (!expected) return c.json({ error: "bridge_token_unset" }, 503);
  const presented = c.req.header("X-Bridge-Token") ?? "";
  if (!(await tokensMatch(presented, expected))) return c.json({ error: "bad_bridge_token" }, 401);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "invalid_json" }, 400);
  }
  const v = validateProofInput(body);
  if (!v.ok) return c.json({ error: "validation_failed", details: v.errors }, 400);

  const taskId = c.req.param("taskId");
  const task = await c.env.DB.prepare(`SELECT * FROM tasks WHERE id = ?`)
    .bind(taskId)
    .first<Record<string, unknown>>();
  if (!task) return c.json({ error: "task_not_found" }, 404);

  // Object payload: raw artifact when provided (hash-verified), else the metadata
  // manifest itself so the R2 key is never dangling.
  let bytes: Uint8Array;
  if (v.proof.dataBase64 !== undefined) {
    try {
      bytes = Uint8Array.from(atob(v.proof.dataBase64), (ch) => ch.charCodeAt(0));
    } catch {
      return c.json({ error: "invalid_base64" }, 400);
    }
    const actual = await sha256Hex(bytes);
    if (actual !== v.proof.sha256) {
      return c.json({ error: "sha256_mismatch", declared: v.proof.sha256, actual }, 400);
    }
  } else {
    bytes = new TextEncoder().encode(
      JSON.stringify({ manifestOnly: true, sha256: v.proof.sha256, mime: v.proof.mime, note: v.proof.note }),
    );
  }

  const now = Date.now();
  const proofId = crypto.randomUUID();
  const r2Key = `proofs/${taskId}/${v.proof.sha256}`;
  await c.env.MEDIA.put(r2Key, bytes as unknown as ArrayBuffer, {
    httpMetadata: { contentType: v.proof.dataBase64 !== undefined ? v.proof.mime : "application/json" },
  });

  await c.env.DB.prepare(
    `INSERT INTO proofs (id, task_id, sha256, r2_key, mime, gps_lat, gps_lon, note, submitted_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'bridge', ?)`,
  )
    .bind(
      proofId,
      taskId,
      v.proof.sha256,
      r2Key,
      v.proof.mime,
      v.proof.gps?.lat ?? null,
      v.proof.gps?.lon ?? null,
      v.proof.note ?? null,
      now,
    )
    .run();
  await c.env.DB.prepare(
    `UPDATE tasks SET status = 'proof_submitted', proof_id = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(proofId, now, taskId)
    .run();

  const proof = {
    id: proofId,
    taskId,
    sha256: v.proof.sha256,
    r2Key,
    mime: v.proof.mime,
    gps: v.proof.gps,
    note: v.proof.note,
    submittedBy: "bridge",
    createdAt: now,
  };
  await insertEvent(
    c.env.DB,
    "proof_submitted",
    { type: "proof_submitted", proof, task: { ...task, status: "proof_submitted", proof_id: proofId, updated_at: now } },
    now,
  );
  return c.json({ ok: true, proof }, 201);
});
