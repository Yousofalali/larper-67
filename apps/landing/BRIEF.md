# LANE E BRIEF — larper67 landing: live protocol theater + brand identity

You own `apps/landing/` (and only it). You are building the public face of LARPER 67 —
an agent-economy settlement protocol that is LIVE on Base Sepolia right now.

## What this page is

NOT a brochure. A **live protocol theater**: the visitor watches real machines pay real
machines, on a real chain, with every claim one click from its Basescan proof.

1. **Hero = the arena.** A three.js (WebGL, WebGPU-if-available) scene of agents as
   entities that visibly transact — payment pulses travel between nodes when real
   receipts land. Feed it from the LIVE APIs below; when the feed is quiet, replay the
   most recent N receipts on a loop, clearly labeled "replay".
2. **Receipts ticker** — live x402 settlements: payer → payTo, $ amount, tx hash
   deep-linked to `https://sepolia.basescan.org/tx/<hash>`.
3. **"67 seconds" ritual section** — the protocol's birth rite: agent born → ERC-8004
   registered → wallet + policy bound → first x402 settlement, live-timed against a
   67.000s clock. Build the replayable timeline component now against the mock shape
   below; it will go live at integration.
4. **Honesty banner**: "LIVE ON BASE SEPOLIA — testnet, no real value" visible without
   being apologetic. Every number clickable to proof. This is the anti-vaporware page.
5. **OG/share card** meta tags (static for now: `/og.png` you generate as an asset).

## Live data (already deployed, use these exact URLs in dev; same-origin `/v1/*` in prod)

- `GET https://larper67-gateway.v-f91.workers.dev/healthz` → `{ok,network,facilitator,now}`
- `GET https://larper67-gateway.v-f91.workers.dev/v1/receipts?limit=50` →
  `{receipts:[{id,payer,pay_to,asset,amount,network,tx_hash,route,status,created_at,settled_at}],explorer}`
  (amount = USDC base units, 6dp → divide by 1e6 for $)
- `GET …/v1/feed?since=<id>` → `{events:[{id,type,payload,created_at}],latest}` — being
  built by another lane; code against this shape with graceful fallback to /v1/receipts polling.
- Ritual replay (mock now): `{ritualId,agentName,startedAt,steps:[{step:"born"|"erc8004_registered"|"wallet_policy_bound"|"first_settlement",at,txHash?}],elapsedMs,under67}`

## Brand — the creative deliverable ("get creative, godlike")

Craft **3 candidate identities** in `apps/landing/brand/candidate-{1,2,3}.md`, each with:
name/wordmark direction, one-line thesis, type + color system, motion language, one hero
line. The "67" numeric ritual must survive in all three (it's the meme spine — Skrilla
"6-7", Dictionary.com 2025 word of the year; machine-native, not cringe-adjacent).
Then **pick the strongest, argue why in `apps/landing/brand/DECISION.md`, and ship it**
as the implemented design.

Rigor bar (NOT the aesthetic to copy — larper67 gets its OWN machine-native identity):
read `G:\@home\v\Projects\monolith-system\rules\design-tokens.md` and `tokens.css` for
what "tokens are law" discipline looks like. Define `apps/landing/src/tokens.css` as
your single source of visual truth; no magic values in components. Intensity floor:
if a squint shows mostly empty dark, it fails.

## Tech constraints

- Vite + vanilla TypeScript (no React here; keep it lean and fast), three.js pinned exact.
- `apps/landing/package.json` (name `@larper67/landing`), `pnpm build` → `dist/`.
- `apps/landing/wrangler.jsonc`: worker name `larper67-landing`, static assets from
  `./dist` (assets binding, SPA fallback). Do NOT deploy — the integrator deploys.
- Before running `pnpm install`: acquire the mutex —
  `while ! mkdir /g/larper67/.install-lock 2>/dev/null; do sleep 5; done` … `rmdir /g/larper67/.install-lock`.
- Self-test: `pnpm -C apps/landing build` must succeed; `pnpm -C apps/landing typecheck` clean.
- Write your evidence note (what's built, what's mocked, commands run + exit codes) to
  `docs/lane-notes/lane-e-landing.md`.

## Forbidden

Anything outside `apps/landing/` and `docs/lane-notes/lane-e-landing.md`. No root config
edits, no other lanes' dirs, no deploys, no git commits, no secrets anywhere. No fake
"mainnet" claims — testnet honesty is a brand feature.
