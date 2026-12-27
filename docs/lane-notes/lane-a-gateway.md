# Lane A — gateway (stage 2A) evidence note

Date: 2026-07-16. Scope: `apps/gateway/**` only. Stage-1 skeleton extended, not regressed
(402 challenge re-verified live, see smoke).

## What's built

| Piece | File(s) | Status |
|---|---|---|
| PaymentProvider seam impl (x402) | `src/payments/x402.ts` | LIVE — wraps the proven Stage-1 wiring (`HTTPFacilitatorClient` + `x402ResourceServer` + `ExactEvmScheme` + `paymentMiddleware`); adds `quote/verify/settle/receipt` via the facilitator client and `usdToBaseUnits` exact conversion |
| AP2 / MPP providers | `src/payments/stubs.ts` | TYPED STUBS — every method throws `ProviderNotLiveError`; never fake-live |
| SIWE auth | `src/auth.ts` | LIVE — `POST /v1/auth/nonce\|verify\|logout`; viem/siwe (`generateSiweNonce/parseSiweMessage/validateSiweMessage`) + offline `verifyMessage` from `viem/utils` |
| Sessions | `src/auth.ts` | D1 `sessions` rows, 24 h expiry; HMAC-signed cookie `l67_session` (hono `setSignedCookie` with `SESSION_SECRET`), HttpOnly SameSite=Lax Secure Path=/ |
| Admin kill-switch | `src/admin.ts` | `POST /v1/admin/pause\|unpause` gated on `ADMIN_ADDRESSES`; state in D1 `admin_state`; `pause_changed` event; `onBeforeSettle` hook aborts settle when paused and **fails closed** on any pause-state read error; `/healthz` reports `paused` + `pauseState` |
| Public reads + tasks | `src/public.ts` | `GET /v1/feed?since=&limit=` (id-cursor, `{events,latest}`), `GET /v1/agents`, `GET /v1/tasks`, `POST /v1/tasks` (SIWE-gated, plain-check validation, `task_created` event) |
| Policies | `src/policies.ts` | `GET/PUT /v1/policies/:agentId` (SIWE-gated); `validatePolicyRule` plain checks against protocol `PolicyRule` — no zod crosses the seam |
| Proofs intake | `src/proofs.ts` | `POST /v1/proofs/:taskId`, `X-Bridge-Token` == `BRIDGE_TOKEN` (digest-compared); artifact → R2 `proofs/<taskId>/<sha256>` (sha256 of payload verified server-side, mismatch → 400; manifest-only object stored when no `dataBase64`); `proofs` row + `proof_submitted` event + task → `proof_submitted` |
| SPA serving | `wrangler.jsonc` | `assets` → `../web/dist`, binding `ASSETS`, `not_found_handling: single-page-application`, `run_worker_first: ["/v1/*", "/healthz"]` (keeps API away from SPA rewrite); worker `notFound` defers non-API paths to ASSETS |
| Migration 0002 | `migrations/0002_stage2a.sql` | ADDITIVE: `admin_state`, `nonces` (single-use SIWE, 10 min TTL, consumed via `DELETE … RETURNING`-style change count), `idx_tasks_created` |

## Checks run (real commands, real exit codes)

| Check | Command | Exit code |
|---|---|---|
| Typecheck | `pnpm -C apps/gateway typecheck` (tsc --noEmit) | **0** |
| Unit tests | `pnpm test` in apps/gateway (PowerShell) — vitest 4.1.10, **3 files / 39 tests, all passed** | **0** |
| Local migration | `wrangler d1 migrations apply larper67-ledger --local` → 0002 ✅ | **0** |
| Smoke | `wrangler dev --port 8791` + `node scripts/smoke.mjs` — **26/26 PASS** (healthz, 402 challenge intact w/ correct decoded accepts, SIWE nonce→verify→cookie roundtrip with viem-signed message, 401 unauth, task create + feed event, policy PUT/GET roundtrip + 401, non-admin 403, admin pause → healthz `paused:true` → unpause, pause_changed events, proof store + bad-token 401 + task status flip, logout kills session) | **0** |
| SPA | `curl /` → 200 text/html (lane C's real dist build); `/console/tasks` → 200 index.html fallback; `/v1/ping` still 402 | **0** |
| Install | `pnpm install` under mutex `/g/larper67/.install-lock` (waited for another lane's install, acquired, released) | **0** |

Unit tests cover: full SIWE verify matrix (valid, forged sig, wrong domain, wrong chain,
expired, garbage), pause hook incl. **fail-closed on D1 error and on getter throw**,
`parseAdminAddresses`, `usdToBaseUnits` exactness, stub throw behavior, policy/task/proof
validators, bridge-token comparison.

## Secrets the integrator must set before remote deploy

| Name | Kind | Notes |
|---|---|---|
| `SESSION_SECRET` | `wrangler secret put SESSION_SECRET` | signs session cookies; auth routes return 503 until set |
| `BRIDGE_TOKEN` | `wrangler secret put BRIDGE_TOKEN` | shared with bridge worker for `POST /v1/proofs/:taskId`; proofs route returns 503 until set |

Vars added to `wrangler.jsonc`: `ADMIN_ADDRESSES` (defaults to deployer + payTo from
DECISIONS.md §14). Local dev values live in `apps/gateway/.dev.vars` (confirmed gitignored);
the local ADMIN_ADDRESSES additionally contains a throwaway smoke-test address (address
only — its key was generated per-run and never persisted in the repo).

Remote migration needed at deploy: `pnpm -C apps/gateway migrate:remote` (0002).

## Stubs / known gaps (honest list)

- **AP2/MPP**: typed stubs, throw on call. No fake behavior anywhere.
- **SIWE is EOA-only**: offline `verifyMessage` from `viem/utils` — ERC-1271 contract
  wallets not supported; upgrading requires an RPC `publicClient.verifySiweMessage`.
- **Policy write authz**: any SIWE session may PUT any agent's policy (mandate said
  "SIWE-gated" — implemented exactly that). Ownership/admin scoping is a stage-4
  hardening item; flagged for the adversarial fleet.
- **Bridge auth is a shared token** (interim per mandate); service-binding upgrade is the
  stage-3 path.
- **`/` JSON route** still exists in the worker but is shadowed by the assets layer once
  `apps/web/dist/index.html` exists (it already does — lane C shipped a real build while
  this lane was testing; my placeholder was overwritten, which is fine and expected).
- **Nonce GC**: expired nonces are rejected but not swept; rows are tiny. Cron sweep =
  integrator nice-to-have.
- Git Bash quirk: `pnpm test` fails with "Access is denied" under MSYS bash (shim issue);
  works under PowerShell and via `node node_modules/vitest/vitest.mjs run`. Not a code issue.

## Not covered (scope floor honesty)

- No deploy (integrator-owned per lane rules). No git commits (ditto).
- Paid-ping settle e2e not re-run against the live facilitator this session (needs funded
  payer; Stage-1 proved it and the 402 challenge + accepts payload are verified unchanged;
  the new `onBeforeSettle` hook only runs at settle time — its abort behavior is
  unit-tested, and the paused/unpaused D1 path is smoke-tested via healthz).
- `/v1/ritual/*` routes are stage 2B (not this lane's mandate).
