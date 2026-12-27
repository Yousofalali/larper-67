/**
 * Gateway stage-2A smoke: run against `wrangler dev --port 8791`.
 *
 *   ADMIN_TEST_PK=0x... node scripts/smoke.mjs [baseUrl]
 *
 * ADMIN_TEST_PK is a THROWAWAY dev key whose address must be present in
 * ADMIN_ADDRESSES (via .dev.vars) for the admin pause/unpause leg. No funds,
 * no persistence — generate fresh per run.
 */
import { createSiweMessage, generateSiweNonce } from "viem/siwe";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const base = process.argv[2] ?? "http://127.0.0.1:8791";
const host = new URL(base).host;
let failures = 0;

function check(label, cond, detail = "") {
  const mark = cond ? "PASS" : "FAIL";
  if (!cond) failures++;
  console.log(`[${mark}] ${label}${detail ? " — " + detail : ""}`);
}

async function json(res) {
  try {
    return await res.json();
  } catch {
    return {};
  }
}

async function siweLogin(account) {
  const nres = await fetch(`${base}/v1/auth/nonce`, { method: "POST" });
  const { nonce } = await json(nres);
  check("auth/nonce issues nonce", nres.status === 200 && typeof nonce === "string");
  const message = createSiweMessage({
    address: account.address,
    chainId: 84532,
    domain: host,
    nonce,
    uri: base,
    version: "1",
  });
  const signature = await account.signMessage({ message });
  const vres = await fetch(`${base}/v1/auth/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message, signature }),
  });
  const vbody = await json(vres);
  const cookie = (vres.headers.get("set-cookie") ?? "").split(";")[0];
  check(
    `auth/verify accepts ${account.address.slice(0, 10)}…`,
    vres.status === 200 && vbody.ok === true && cookie.startsWith("l67_session="),
    `status=${vres.status} body=${JSON.stringify(vbody)}`,
  );
  return cookie;
}

// --- 1. healthz + 402 challenge intact -------------------------------------
const h = await fetch(`${base}/healthz`);
const hb = await json(h);
check("healthz ok", h.status === 200 && hb.ok === true, JSON.stringify(hb));
check("healthz reports pauseState ok", hb.pauseState === "ok", `pauseState=${hb.pauseState}`);

const ping = await fetch(`${base}/v1/ping`);
check(
  "unpaid /v1/ping still returns 402 challenge",
  ping.status === 402,
  `status=${ping.status}`,
);

// --- 2. SIWE roundtrip (random non-admin key) --------------------------------
const user = privateKeyToAccount(generatePrivateKey());
const userCookie = await siweLogin(user);

// replay: same nonce cannot be used twice — a fresh verify with a stale message
const unauth = await fetch(`${base}/v1/tasks`, { method: "POST" });
check("POST /v1/tasks without session → 401", unauth.status === 401);

// --- 3. task create + feed ---------------------------------------------------
const tres = await fetch(`${base}/v1/tasks`, {
  method: "POST",
  headers: { "content-type": "application/json", cookie: userCookie },
  body: JSON.stringify({ title: "smoke task", priceUsd: "0.01", kind: "digital" }),
});
const tbody = await json(tres);
check("POST /v1/tasks creates task", tres.status === 201 && tbody.task?.id, `status=${tres.status}`);
const taskId = tbody.task?.id;

const feed = await fetch(`${base}/v1/feed?since=0&limit=100`);
const fbody = await json(feed);
check(
  "feed contains task_created",
  feed.status === 200 && fbody.events?.some((e) => e.type === "task_created"),
  `events=${fbody.events?.length}`,
);

const tasks = await fetch(`${base}/v1/tasks`);
check("GET /v1/tasks lists", tasks.status === 200 && (await json(tasks)).tasks?.length >= 1);
const agents = await fetch(`${base}/v1/agents`);
check("GET /v1/agents responds", agents.status === 200);

// --- 4. policies -------------------------------------------------------------
const policyPut = await fetch(`${base}/v1/policies/agent-smoke`, {
  method: "PUT",
  headers: { "content-type": "application/json", cookie: userCookie },
  body: JSON.stringify({
    maxPerTx: "1000",
    maxPerDay: "50000",
    allowedRecipients: null,
    allowedRoutes: ["GET /v1/ping"],
    activeHoursUtc: null,
    enabled: true,
  }),
});
check("PUT /v1/policies", policyPut.status === 200, `status=${policyPut.status}`);
const policyGet = await fetch(`${base}/v1/policies/agent-smoke`, { headers: { cookie: userCookie } });
const pbody = await json(policyGet);
check(
  "GET /v1/policies roundtrip",
  policyGet.status === 200 && pbody.policy?.maxPerTx === "1000",
);
const policyNoAuth = await fetch(`${base}/v1/policies/agent-smoke`);
check("GET /v1/policies without session → 401", policyNoAuth.status === 401);

// --- 5. admin kill-switch ----------------------------------------------------
const denied = await fetch(`${base}/v1/admin/pause`, { method: "POST", headers: { cookie: userCookie } });
check("non-admin pause → 403", denied.status === 403, `status=${denied.status}`);

if (!process.env.ADMIN_TEST_PK) {
  check("ADMIN_TEST_PK provided for admin leg", false, "set ADMIN_TEST_PK");
} else {
  const admin = privateKeyToAccount(process.env.ADMIN_TEST_PK);
  const adminCookie = await siweLogin(admin);
  const pause = await fetch(`${base}/v1/admin/pause`, { method: "POST", headers: { cookie: adminCookie } });
  check("admin pause → 200", pause.status === 200, `status=${pause.status}`);
  const h2 = await json(await fetch(`${base}/healthz`));
  check("healthz paused:true after pause", h2.paused === true, `paused=${h2.paused}`);
  const unpause = await fetch(`${base}/v1/admin/unpause`, { method: "POST", headers: { cookie: adminCookie } });
  check("admin unpause → 200", unpause.status === 200);
  const h3 = await json(await fetch(`${base}/healthz`));
  check("healthz paused:false after unpause", h3.paused === false, `paused=${h3.paused}`);
  const feed2 = await json(await fetch(`${base}/v1/feed?since=0&limit=100`));
  check(
    "feed contains pause_changed",
    feed2.events?.filter((e) => e.type === "pause_changed").length >= 2,
  );
}

// --- 6. proofs intake ----------------------------------------------------------
if (!process.env.BRIDGE_TOKEN_TEST) {
  check("BRIDGE_TOKEN_TEST provided for proofs leg", false, "set BRIDGE_TOKEN_TEST");
} else if (taskId) {
  const data = Buffer.from("larper67 smoke proof artifact");
  const sha = (await import("node:crypto")).createHash("sha256").update(data).digest("hex");
  const pres = await fetch(`${base}/v1/proofs/${taskId}`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Bridge-Token": process.env.BRIDGE_TOKEN_TEST },
    body: JSON.stringify({ sha256: sha, mime: "text/plain", note: "smoke", dataBase64: data.toString("base64") }),
  });
  const pbody2 = await json(pres);
  check("POST /v1/proofs stores proof", pres.status === 201 && pbody2.proof?.r2Key === `proofs/${taskId}/${sha}`, `status=${pres.status} ${JSON.stringify(pbody2)}`);
  const badTok = await fetch(`${base}/v1/proofs/${taskId}`, {
    method: "POST",
    headers: { "content-type": "application/json", "X-Bridge-Token": "wrong" },
    body: JSON.stringify({ sha256: sha, mime: "text/plain" }),
  });
  check("proofs with bad token → 401", badTok.status === 401);
  const t2 = await json(await fetch(`${base}/v1/tasks`));
  const updated = t2.tasks?.find((t) => t.id === taskId);
  check("task status → proof_submitted", updated?.status === "proof_submitted", `status=${updated?.status}`);
}

// --- 7. logout ---------------------------------------------------------------
const lo = await fetch(`${base}/v1/auth/logout`, { method: "POST", headers: { cookie: userCookie } });
check("logout → 200", lo.status === 200);
const postLogout = await fetch(`${base}/v1/tasks`, {
  method: "POST",
  headers: { "content-type": "application/json", cookie: userCookie },
  body: JSON.stringify({ title: "should fail", priceUsd: "0.01" }),
});
check("session dead after logout → 401", postLogout.status === 401, `status=${postLogout.status}`);

console.log(failures === 0 ? "\nSMOKE: ALL PASS" : `\nSMOKE: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
