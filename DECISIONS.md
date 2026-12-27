# DECISIONS — larper67

> _Public snapshot: machine-local paths, operator vault names and the live D1 database id are redacted; no secrets were ever committed. All on-chain activity described here is Base Sepolia **testnet** only._

Dated, binding unless superseded. Format: what / why / evidence.

## 2026-07-16 — Stage 0/1

1. **x402 v2 scoped packages pinned exact `2.18.0`** (`@x402/core|evm|hono|fetch`). The unscoped
   `x402-*` line is frozen v1 (dossier was stale on this). Verified via `pnpm view` this session.
2. **Facilitator = `https://x402.org/facilitator`** (keyless, testnet). Never self-host. Behind
   `FACILITATOR_URL` env for future swap (CDP facilitator on mainnet = V decision).
3. **ERC-8004: Identity + Reputation only.** Validation registry NOT deployed on Base Sepolia
   (verified `eth_getCode` empty this session — plan ground truth). Build no code against it.
4. **ERC-8183 is vapor** → we own escrow (`LarperEscrow`, dispute window). Dossier §Caveats concurs.
5. **Safe descoped to "wired, not live"**: AllowanceModule not deployed on 84532. Custody sits
   behind the wallet interface; enforcement = deterministic policy interceptor + escrow.
6. **zod schism**: `agents` wants zod4, `@x402/evm` wants zod3 → each app pins its own zod;
   `packages/protocol` exports types + constants ONLY (no zod instances cross the seam).
7. **ElizaOS off critical path** (2.x beta churn; dossier's "production-ready v2.0.2" wrong).
   `services/eliza` = scaffold only.
8. **Per-app SIWE via `viem/siwe`** (viem ≥2.55 built-in) — no `siwe` package, no Clerk.
9. **D1 `larper67-ledger`**, R2 `larper67-proofs` — instance-specific Cloudflare resources.
   The public repo ships placeholders; the live testnet deployment keeps its own bindings
   (not secrets).
10. **Deploy auth = wrangler OAuth**, env token must be unset for wrangler commands (it
    shadows OAuth creds). One-tap fired 2026-07-16.
11. **PNPM workspace build** from the repository root; the Tauri shell is built in CI.
    Machine-local build paths are omitted from the public snapshot.
12. **Testnet-only, honest badge**: every public claim deep-links to Basescan. Mainnet, tokens,
    Phase-3 arena = V decisions (MiCA/Jordan gates, dossier §5) — `PHASE_GATES.phase3_arena.enabled=false`.
13. **Schema 0001 frozen** as the seam; gateway lane is sole schema owner; additive migrations only.
14. **Wallets**: deployer `0x2b6EDf7Da9216e187A332eD9aDCC6D808AA8a36d`, payTo
    `0x58912c0a3C9CC86990E326654506D3Db279B12Dc`, payer `0xD89616DDB82e449400673B4B56E345A0086983da`.
    Public **testnet** addresses only. Private keys live in the operator's local secret store —
    never in the repo, never in transcripts or release artifacts.
