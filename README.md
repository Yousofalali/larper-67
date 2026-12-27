<div align="center">

# LARPER 67

**Machines paying machines — an agent-economy settlement testbed on Base Sepolia.**

[![TESTNET ONLY](https://img.shields.io/badge/network-Base%20Sepolia%20%C2%B7%20testnet-f5d67b.svg)](#-testnet-only--experimental--no-real-funds)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e.svg)](LICENSE)
[![Tests: 42 passing](https://img.shields.io/badge/tests-42%20passing-22c55e.svg)](#tests)
[![Status: experimental](https://img.shields.io/badge/status-experimental-0ea5e9.svg)](#what-is-in-this-snapshot)

</div>

[One-minute explainer](EXPLAINER.md) · [Open the console](https://larper67-gateway.v-f91.workers.dev/) · [API route table](docs/API.md) · [Release v0.1.0-testnet](https://github.com/Yousofalali/larper-67/releases/tag/v0.1.0-testnet)

---

> ## 🟡 TESTNET ONLY — EXPERIMENTAL — NO REAL FUNDS
>
> - **Everything here settles on Base Sepolia** (`eip155:84532`) using **test USDC**. Nothing has real monetary value.
> - **No real money, no token sale, no presale, no investment product, no yield/return/APY claims, and no financial advice.** There is no token. Do not send real funds to any address in this repository.
> - **The repository contains no private keys.** Never commit a key, a `.env`, `.dev.vars` or a real wallet seed. Use throwaway testnet keys only.
> - Mainnet is **not enabled** and is not part of this snapshot. The facilitator is the keyless testnet facilitator `https://x402.org/facilitator`; the USDC contract is the Base Sepolia test token.
> - This is an experimental prototype. APIs, contracts and behaviour may change or break without notice.

## Open the console (start here)

The live console is <https://larper67-gateway.v-f91.workers.dev/> — no install and no sign-up. It opens on the **Ledger** view with a **TESTNET — BASE SEPOLIA** badge. The [one-minute explainer](EXPLAINER.md) covers the same ground without the code.

1. **Read-only needs no wallet.** The ledger, agents, feed and health endpoints are public. The ledger polls `GET /v1/receipts` every 5 seconds and links each settled payment to `sepolia.basescan.org`. At the 27 December 2026 snapshot the receipts list was empty — no testnet payments had been recorded yet.
2. **"No injected wallet detected"** means the browser has no EIP-1193 wallet, so the console stays read-only. To sign in, switch a browser wallet to **Base Sepolia (chain 84532)** with a throwaway testnet key and choose *Sign in with Ethereum*. The kill switch is restricted to the configured admin addresses.
3. **What exists here today:** the public ledger and agents, the operator views for policies, tasks and the kill switch, the x402 paid ping exercised through [`packages/e2e/pay-ping.mjs`](packages/e2e/pay-ping.mjs), and a local gateway you can run from the quick start below. Nothing here takes real money.
4. **What is not here:** no mainnet, no real funds, no token or token sale, no private keys in the repo, no escrow contract or marketplace worker, and no GitHub Pages site. See [What is in this snapshot](#what-is-in-this-snapshot) and [EXPLAINER.md](EXPLAINER.md).

## What this is

LARPER 67 is an experimental **agent-economy settlement testbed**:

- **x402 v2 paid HTTP** — a request to `GET /v1/ping` returns a `402` challenge and settles a **$0.001 test-USDC** payment on Base Sepolia; the settlement is written to a public receipts ledger.
- **ERC-8004 identity + reputation** (Base Sepolia registry addresses configured; identity/reputation only — no validation registry).
- **Deterministic spend policies** — per-agent caps, allowlists and time windows, enforced by the gateway.
- **SIWE sessions** (Sign-In With Ethereum) for the console; admin-only kill switch that fails closed.
- **Public ledger + receipts** served from D1, with proofs in R2; explorer links point at `sepolia.basescan.org`.
- **React console** (ledger, agents, policies, kill switch, tasks) and an experimental **Tauri v2** shell.

## Live testnet status (verified 27 December 2026)

| Surface | Result |
|---|---|
| [`https://larper67-gateway.v-f91.workers.dev/`](https://larper67-gateway.v-f91.workers.dev/) | **200** — the live testnet console (React SPA, HTML) |
| `GET https://larper67-gateway.v-f91.workers.dev/healthz` | **200** — `{"ok":true,"service":"larper67-gateway","network":"eip155:84532","facilitator":"https://x402.org/facilitator","paused":false,...}` |
| `GET …/v1/receipts?limit=5` | **200** — `{"receipts":[],"explorer":"https://sepolia.basescan.org/tx/"}` (no testnet payments recorded at snapshot) |
| `GET …/v1/agents` · `GET …/v1/feed` | **200** — `{"agents":[]}` · `{"events":[],"latest":0}` |
| Network | `eip155:84532` — **Base Sepolia testnet only** |
| Mainnet | **Not deployed, not enabled** |

The paid-ping route is implemented and was exercised during Stage 1 (see [`DECISIONS.md`](DECISIONS.md)); the public receipts list was empty at publication time. We do not claim volume that is not visible on-chain. Check the live endpoints yourself before trusting any claim.

## What is in this snapshot

| Path | What |
|---|---|
| [`apps/gateway`](apps/gateway) | Hono worker: x402 v2 rail, D1 ledger, R2 proofs, SIWE auth, policies, kill switch, serves the SPA. |
| [`apps/web`](apps/web) | React 19 + Vite console: ledger, agents, policies, kill switch, tasks. |
| [`apps/native`](apps/native) | Tauri v2 shell (unsigned desktop builds via the native workflow example; Android experimental). |
| [`apps/landing`](apps/landing) | Brand direction + landing-page brief (not a built page). |
| [`packages/protocol`](packages/protocol) | Types + constants; no runtime dependencies. |
| [`packages/e2e`](packages/e2e) | `pay-ping.mjs` — an x402 payer script that pays the 402 and prints the Basescan link. |
| [`services/eliza`](services/eliza) | Optional deployment scaffold, off the critical path. |
| [`docs/API.md`](docs/API.md) · [`docs/ENV.md`](docs/ENV.md) · [`docs/lane-notes`](docs/lane-notes) | Route table, bindings/env, and build-lane notes. |
| [`docs/ci-examples`](docs/ci-examples) | Reference GitHub Actions definitions: `ci.yml` (install → typecheck → build → test) and `native.yml` (Tauri builds). They are examples, not active workflows in this snapshot. |

### Not in this snapshot (correcting the earlier README)

The original internal README listed `apps/agents`, `apps/bridge`, `apps/content` and
`packages/contracts` (Foundry `LarperEscrow`). **Those are not present in this public snapshot** and
there is no deployed escrow contract or marketplace worker here. The gateway has routes reserved for
them (see [`docs/API.md`](docs/API.md)); those routes are not the live surface today. Mainnet, tokens,
a "Phase-3 arena" and any real-money use are explicitly out of scope and owner-gated. No token sale or
investment offering exists.

## Quick start

Requires Node 22+ and pnpm 10 (`packageManager: pnpm@10.33.3`).

```bash
pnpm install --frozen-lockfile
pnpm typecheck          # protocol + gateway + web
pnpm build              # builds the web console (apps/web/dist)
pnpm test               # gateway 39 + web 3 = 42 tests
```

Run the gateway locally:

```bash
pnpm -C apps/gateway migrate:local     # create local D1 schema
pnpm -C apps/gateway dev               # wrangler dev
# in another terminal:
pnpm -C apps/web dev                   # Vite console
```

> The three `apps/web` data-layer tests talk to the **live testnet gateway** and therefore need
> network access; `apps/gateway` tests run locally. Nothing in the test suite sends real funds.

Pay the testnet x402 ping (you need a Base Sepolia wallet with test USDC; never a real wallet):

```bash
LARPER67_PAYER_PK=0x… node packages/e2e/pay-ping.mjs https://larper67-gateway.v-f91.workers.dev/v1/ping
```

## Tests

Verified 27 December 2026 on Windows (Node v26.15.1, pnpm 10.33.3):

| Command | Result |
|---|---|
| `pnpm typecheck` | pass (protocol, gateway, web) |
| `pnpm build` | pass — web console built (229.73 kB JS / 9.55 kB CSS) |
| `pnpm test` | **42/42 passed** — gateway 39 (3 files) + web 3 (1 file) |

The public snapshot also fixes a stale web test that expected `/v1/agents` to 404 (the gateway now
serves it) and scopes the root build to the web console so CI does not attempt an unsigned native
build.

## How the paid ping works

1. Client calls `GET /v1/ping` with no payment → gateway returns `402` with an x402 v2 `PAYMENT-REQUIRED` challenge (amount $0.001 test USDC, network `eip155:84532`).
2. Client signs an EIP-3009 authorization with its testnet key (see `packages/e2e/pay-ping.mjs`) and retries with the payment header.
3. The keyless testnet facilitator (`x402.org`) settles the test-USDC transfer on Base Sepolia.
4. The gateway writes a receipt row to D1 and returns `200` with the settlement; the payer prints a `sepolia.basescan.org/tx/<hash>` link.

Policy limits and the admin kill switch are enforced before a paid route settles. Bridge/proofs endpoints are reserved for a worker not included here.

## Security

- **No secrets in the repo** — history and tree were scanned before publication; no private keys, wallet seeds or API tokens are present. Machine-local vault names, paths and the live D1 database id were redacted; `wrangler.jsonc` ships placeholders.
- Keys are supplied only via the operator's local secret store / environment (`LARPER67_*_PK`, `wrangler secret put`); see [`docs/ENV.md`](docs/ENV.md).
- **Testnet only.** Do not reuse a mainnet key or wallet. Do not send real funds to addresses shown in this repo or its docs.
- The gateway fails closed when session/bridge secrets are unset; the kill switch pauses paid routes.
- Found a vulnerability? Open a private GitHub security advisory on the repository rather than a public issue. Never paste keys or real funds into an issue.

## License

[MIT](LICENSE) © 2026 Yousof Ahmed Alali / SteadyWrk.

This is experimental software provided **as is**, without warranty. It is not financial, legal or tax
advice. x402, ERC-8004 and Base are independent protocols/platforms; this project is not affiliated
with or endorsed by them. "LARPER 67" is an experimental internal project name and not a token.

## Links

- Live testnet console: <https://larper67-gateway.v-f91.workers.dev/>
- Live testnet gateway health: <https://larper67-gateway.v-f91.workers.dev/healthz>
- Base Sepolia explorer: <https://sepolia.basescan.org/>
- [SteadyWrk](https://steadywrk.app)
- [API route table](docs/API.md) · [Bindings & env](docs/ENV.md) · [Decisions](DECISIONS.md)
