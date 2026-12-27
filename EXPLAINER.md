# LARPER 67 — the one-minute explainer

**What it is.** LARPER 67 is an experimental **agent-economy settlement testbed** on **Base Sepolia** (`eip155:84532`). A small gateway implements an x402 v2 paid HTTP route (`GET /v1/ping`, **$0.001 test USDC**), writes each settlement to a public receipts ledger, and serves a React console for the ledger, agents, policies, tasks and an admin-only kill switch. ERC-8004 identity and reputation addresses are configured on the same testnet. MIT. Built at SteadyWrk; experimental prototype.

**What it is not.** Read this before touching anything:

- **Not mainnet.** Mainnet is not deployed and not enabled. Nothing here has real monetary value.
- **No real funds.** Base Sepolia test USDC and test ETH only. Never use a mainnet key or a wallet holding real assets. Do not send real funds to any address in this repository or its docs.
- **No token, no token sale, no presale, no airdrop, no investment product, no yield/APY claim, and no financial advice.** "LARPER 67" is an experimental project name, not a token.
- **No private keys in the repository.** No key, seed, `.env` or `.dev.vars` is committed. Use throwaway testnet keys only.
- **Not a product and not audited.** APIs and behaviour may break without notice. It is a testbed, not a payment processor, escrow service or marketplace.
- **No escrow or marketplace in this snapshot.** There is no deployed escrow contract or marketplace worker; routes reserved for them are not the live surface.

## Open the console

**Live console:** <https://larper67-gateway.v-f91.workers.dev/>

1. Open the URL in any browser. There is no install and no sign-up. It opens on the **Ledger** view with a **TESTNET — BASE SEPOLIA** badge.
2. **Read-only needs no wallet.** The public ledger, agents, feed and health endpoints are readable without connecting anything. The ledger polls `GET /v1/receipts` every 5 seconds and links each settled payment to `sepolia.basescan.org`. At the 27 December 2026 snapshot the receipts list was empty; no testnet payments were recorded then.
3. **"No injected wallet detected"** in the top bar simply means the browser has no EIP-1193 wallet, so the console stays read-only. To sign in, use a browser wallet switched to **Base Sepolia (chain 84532)** with a throwaway testnet key, then choose *Sign in with Ethereum*. The kill switch is restricted to the configured admin addresses.
4. The paid route is exercised from the command line with the x402 payer script (`packages/e2e/pay-ping.mjs`), which signs a test-USDC authorization and prints the Basescan link. It never sends real funds.

## What is in this snapshot

- [`apps/gateway`](apps/gateway) — Hono Worker: x402 v2 rail, D1 ledger, R2 proofs, SIWE sessions, policies, kill switch, serves the console.
- [`apps/web`](apps/web) — React 19 + Vite console: ledger, agents, tasks, policies, kill switch, ritual.
- [`apps/native`](apps/native) — experimental Tauri v2 shell (unsigned desktop builds; Android experimental).
- [`apps/landing`](apps/landing) — brand direction and landing-page brief; not a built page.
- [`packages/protocol`](packages/protocol) · [`packages/e2e`](packages/e2e) — shared types/constants and the `pay-ping.mjs` payer.
- [`services/eliza`](services/eliza) — optional deployment scaffold, off the critical path.
- [`docs/API.md`](docs/API.md) · [`docs/ENV.md`](docs/ENV.md) · [`docs/lane-notes`](docs/lane-notes) · [`docs/ci-examples`](docs/ci-examples) — route table, bindings/env and reference CI.

## What is not in this snapshot

`apps/agents`, `apps/bridge`, `apps/content` and `packages/contracts` (Foundry `LarperEscrow`) appeared in the original internal README and are **not present here**. There is no deployed escrow contract or marketplace worker, no mainnet deployment, no token, and no real-money use. There is also **no GitHub Pages site**; the repository homepage points at the Worker console. See the [README](README.md) for the full "in / not in" table and the [SECURITY.md](SECURITY.md) for handling rules.

## Check the claims yourself

```bash
curl -s https://larper67-gateway.v-f91.workers.dev/healthz
# {"ok":true,"service":"larper67-gateway","network":"eip155:84532",...}

curl -s "https://larper67-gateway.v-f91.workers.dev/v1/receipts?limit=5"
# {"receipts":[],"explorer":"https://sepolia.basescan.org/tx/"} at the 27 Dec 2026 snapshot

git clone https://github.com/Yousofalali/larper-67.git && cd larper-67
pnpm install --frozen-lockfile
pnpm typecheck && pnpm build && pnpm test   # gateway 39 + web 3 = 42 tests
```

The three web data-layer tests read the live testnet gateway; the gateway tests run locally. Nothing in the test suite sends real funds. The `v0.1.0-testnet` prerelease carries the evidence JSON, the console zip, `SHA256SUMS` and `TESTNET_NOTICE.md`.

## Links

- Live testnet console: <https://larper67-gateway.v-f91.workers.dev/>
- Health: <https://larper67-gateway.v-f91.workers.dev/healthz>
- Repository: <https://github.com/Yousofalali/larper-67>
- Release: <https://github.com/Yousofalali/larper-67/releases/tag/v0.1.0-testnet>
- Base Sepolia explorer: <https://sepolia.basescan.org/>
- [SteadyWrk](https://steadywrk.app) · [API](docs/API.md) · [Decisions](DECISIONS.md) · [MIT licence](LICENSE)
