# larper67 — bindings & env

**Testnet only (Base Sepolia, `eip155:84532`).** Never put mainnet funds or real-wallet private keys in this stack.

## Gateway (`apps/gateway/wrangler.jsonc`)

| Name | Kind | Value (testnet) |
|---|---|---|
| `DB` | D1 binding | `larper67-ledger` — create your own and put its id in `wrangler.jsonc` |
| `MEDIA` | R2 binding | `larper67-proofs` — create your own bucket |
| `PAYMENT_NETWORK` | var | `eip155:84532` (Base Sepolia) |
| `FACILITATOR_URL` | var | `https://x402.org/facilitator` (keyless testnet facilitator; never self-host) |
| `USDC_ADDRESS` | var | `0x036CbD53842c5426634e7929541eC2318f3dCF7e` (testnet USDC) |
| `PAY_TO_ADDRESS` | var | `0x58912c0a3C9CC86990E326654506D3Db279B12Dc` (public testnet receive address) |
| `ERC8004_IDENTITY` | var | `0x8004A818BFB912233c491871b3d84c89A494BD9e` (Base Sepolia) |
| `ERC8004_REPUTATION` | var | `0x8004B663056A597Dffe9eCcC1965A193B7388713` (Base Sepolia) |
| `ESCROW_ADDRESS` | var | **not set** — no escrow contract is part of this snapshot |
| `SESSION_SECRET` | secret | `wrangler secret put` — never in the repo |
| `BRIDGE_TOKEN` | secret | `wrangler secret put` — never in the repo |

The live testnet deployment uses its own Cloudflare account, D1 database and R2 bucket; those
instance identifiers are redacted from the public snapshot. Deploy your own with the placeholders.

## Agents worker (not in this snapshot)

`apps/agents` and `apps/bridge` are referenced in the original stage plan and in `DECISIONS.md`
but are **not included** in this public snapshot. The only live surface today is the gateway
(x402 paid ping) and the web console. If you add workers later, their secrets (`AGENT_PK_*`,
`BRIDGE_TOKEN`) must be provisioned with `wrangler secret put` only.

## Local keys (never in the repo)

Private keys are supplied only through the operator's local secret store or environment
(`LARPER67_DEPLOYER_PK` / `LARPER67_PAYTO_PK` / `LARPER67_PAYER_PK` for deployment/payment
tooling, and `wrangler secret put` for Worker secrets). Nothing in this repository contains a
private key. These are **testnet** keys only — never reuse a real wallet or mainnet key.

## Deploy auth note

A DNS-scoped `CLOUDFLARE_API_TOKEN` cannot deploy Workers. Deploys use wrangler OAuth: run with
the env var **unset** (`env -u CLOUDFLARE_API_TOKEN wrangler deploy`) or wrangler silently
prefers the token and fails.
