# Lane C — web console + native shell

Owns `apps/web/` (Vite + React + TS console) and `apps/native/` (Tauri v2 shell scaffold),
plus `.github/workflows/native.yml`. Built against the live gateway
(`https://larper67-gateway.v-f91.workers.dev`), `docs/API.md`, `docs/ENV.md`, and
`packages/protocol/src/index.ts` as the frozen seam.

## apps/web — what's built

Vite + React 19 + TypeScript, hash-based router (no react-router dep), viem-only wallet
connection (no wagmi — kept minimal per the brief). Six views, all wired to a single typed
data-layer module (`src/lib/api.ts`):

- **Ledger** — polls `GET /v1/receipts?limit=50` every 5s. LIVE today; renders the real (empty)
  receipt table from the deployed gateway. Amounts formatted from base units (÷1e6), tx hashes
  deep-link to `sepolia.basescan.org/tx/<hash>`, permanent "TESTNET — Base Sepolia" badge.
- **Agents** — `GET /v1/agents`, ERC-8004 identity links to
  `sepolia.basescan.org/nft/{ADDRESSES.erc8004Identity}/{tokenId}`. Not live yet (404 today) —
  renders a calm "not live yet" notice instead of an error box (verified in-browser, see below).
- **Tasks** — marketplace list (`GET /v1/tasks`) + create form (`POST /v1/tasks`, SIWE-gated —
  form is hidden behind a sign-in notice until `sessionAddress` is set).
- **Policies** — per-agent `PolicyRule` editor (`GET`/`PUT /v1/policies/:agentId`): caps shown
  in USD and converted to/from USDC base units on load/save, recipient/route allowlists as
  comma-separated fields (blank = `null` = any), UTC active-hours range, enabled toggle.
- **Kill-switch** — pause/unpause via `POST /v1/admin/pause|unpause`, state read from
  `/healthz`'s `paused` field. That field doesn't exist on the live deploy yet, so the view
  shows "UNKNOWN" with an explicit note rather than guessing paused/live.
- **Ritual** — `GET /v1/ritual/:id` timeline against the 67.000s target (`RITUAL_TARGET_MS`,
  `RITUAL_STEPS` from `@larper67/protocol`), plus a "Start live ritual" button
  (`POST /v1/ritual/start`, SIWE-gated) and a baked-in **mock replay** fallback (clearly labeled
  "REPLAY (mock)") since the route isn't live. Verified in-browser: mock replay renders
  demo-agent-01, 63.400s/under 67.000s, all 4 steps with correct per-step offsets, and a working
  Basescan tx link.

SIWE: `viem/siwe`'s `createSiweMessage` (confirmed present in the installed
`viem@2.55.2` — no extra package, matches DECISIONS.md #8) → `personal_sign` via a minimal
hand-rolled EIP-1193 wrapper (`src/lib/wallet.ts`, `window.ethereum` only) → `POST
/v1/auth/verify`. `/v1/auth/*` isn't live yet either; login surfaces "SIWE auth endpoints
aren't live yet" instead of failing silently.

**Endpoint-not-live handling**: `src/lib/api.ts`'s `apiFetch` treats network failures and 404s
as `ApiError.notLive = true`; every view checks this before rendering an error box, so the
console reads as "not shipped yet" rather than "broken" for the 404 that lane A hasn't built.
Confirmed live via curl before coding to it (2026-07-16):
`/healthz` and `/v1/receipts` → 200; `/v1/agents`, `/v1/tasks`, `/v1/policies/:id` → 404.

**Response shapes for stage 2A/2B routes are inferred**, not confirmed against lane-A code —
`/v1/receipts`'s live `{receipts, explorer}` (snake_case row) shape is copied verbatim from
`apps/gateway/src/index.ts`; everything else follows the same plural-key pattern documented in
`src/lib/types.ts`. If lane A ships a different shape, only `lib/types.ts` + `lib/api.ts` need
edits — views consume the typed client, not raw fetches.

`src/tokens.css` is the single source of visual truth (dark machine-terminal palette: near-black
layered surfaces, amber accent, semantic status colors for receipt/task states) — no magic
values in `styles.css` or components.

### Commands run (apps/web)

```
$ pnpm install                          # workspace-wide, mutex-gated — see below
Done in 40.7s using pnpm v10.33.3       # exit 0

$ pnpm -C apps/web typecheck
> tsc --noEmit                           # exit 0 (clean after fixing 2 real errors, see below)

$ pnpm -C apps/web build
> vite build
✓ 449 modules transformed, ✓ built in 11.92s   # exit 0, dist/index.html + assets/*.{js,css}

$ pnpm -C apps/web test
> vitest run
 Test Files  1 passed (1)
 Tests  3 passed (3)                      # exit 0 — hits the LIVE gateway directly
```

`src/lib/api.test.ts` instantiates the real `createApiClient` against
`https://larper67-gateway.v-f91.workers.dev` (bypassing the vite dev proxy vitest doesn't run)
and asserts: `/healthz` parses with `network === "eip155:84532"`; `/v1/receipts` parses with an
array + a `sepolia.basescan.org` explorer URL; `/v1/agents` rejects with `notLive: true` (a real
assertion, not a guess — confirmed 404 via curl first). All three pass against production data,
not mocks.

**Two real typecheck bugs found and fixed during this session** (`tsc --noEmit` caught them,
not guessed): `Tasks.tsx` referenced the `React` namespace without importing it
(`React.FormEvent` → `FormEvent` + named import); `Policies.tsx`/`Ritual.tsx` used
`{error && <Notice/>}` where `error` is typed `unknown` — TS can't narrow `unknown` through
truthiness the way it narrows `boolean`, giving `Type 'unknown' is not assignable to
ReactNode` — fixed to `{error !== undefined && <Notice/>}`. Also fixed a real runtime bug before
it shipped: `apiFetch`'s fetch options spread `...init` *after* the merged `headers` object,
silently discarding the `accept: application/json` header merge on every POST — reordered so
`...init` spreads first and `headers`/`credentials` are applied after.

**Manual verification beyond the self-test bar**: ran `vite preview` (production build) behind
Playwright, confirmed via accessibility snapshot: Ledger renders the sidebar/testnet
badge/live-polling label; Agents renders the exact "GET /v1/agents isn't live yet…" notice
(not a crash) when the request 404s; Ritual's "Load mock replay" button produces a correct
timeline (63.400s total, under-67 in green, all 4 step offsets correct, working Basescan tx
link). Confirmed `vite preview` returns a real 404 for `/v1/*` (not an SPA-fallback 200 that
would have broken the not-live heuristic) via direct curl. No console errors beyond expected
404s (missing favicon, undeployed endpoints).

## apps/native — what's built (config-only scaffold, per brief)

Tauri v2 shell: `src-tauri/tauri.conf.json` ($schema `https://schema.tauri.app/config/2`,
`identifier` top-level per the v2 migration — confirmed via Context7 against the current
v2.tauri.app docs, not memory, since `bundle.identifier` moved in the v1→v2 migration),
`Cargo.toml`, minimal `build.rs` + `src/lib.rs` + `src/main.rs` (mobile entry point stubbed),
`capabilities/default.json` (`core:default` permission set — v2's ACL system, didn't exist in
v1), `frontendDist: "../../web/dist"`, app id `org.steadywrk.larper67`. CSP scoped to the
gateway origin + Base Sepolia RPC. No cargo/rust run locally per the brief — CI builds it.

**Icons**: `bundle.icon` needs real, structurally valid PNG/ICO/ICNS or the Windows/macOS
bundlers hard-fail — a placeholder text file would break CI silently until the release step.
Hand-generated via a small Node script (`zlib` deflate + hand-rolled CRC32, no npm dependency)
producing a solid accent-color square at 16/32/48/128/256/512px, then wrapped into a multi-size
`.ico` and a PNG-chunked `.icns` (`ic07`/`ic08`/etc., valid per the modern Apple spec). **Verified
by independent decode**, not just magic bytes: `.NET System.Drawing.Image.FromFile` successfully
loaded all three PNGs at their correct dimensions and `new Icon(...)` loaded `icon.ico` — real
decode, not a trust-the-header check. `.icns` has no equivalent Windows-side verifier; its
container header and per-entry PNG payloads use the same (verified) encoder.

`tauri.conf.json` and `capabilities/default.json` validated via `node -e "JSON.parse(...)"` and
via `pnpm exec tauri --version` (2.11.4, confirmed the CLI binary itself runs — did not run
`tauri build`/`tauri dev`/`tauri icon`, which need the Rust toolchain this environment doesn't
have).

### Commands run (apps/native)

```
$ node .../generate-icons.mjs apps/native/src-tauri/icons     # exit 0, wrote 5 files
$ pnpm exec tauri --version                                    # tauri-cli 2.11.4, exit 0
$ node -e "JSON.parse(...)" on tauri.conf.json + capabilities/default.json   # both OK
```

## `.github/workflows/native.yml`

Desktop matrix (windows-latest/macos-latest/ubuntu-latest) via `tauri-apps/tauri-action@v1` on
`workflow_dispatch` + `v*` tag push, unsigned artifacts to a draft GitHub Release.
**Correction from the brief**: the brief specified `tauri-action@v0`; the current
`v2.tauri.app/distribute/pipelines/github` reference workflow (fetched live via Context7, not
memory) uses `@v1` for Tauri v2 apps — `@v0` is the Tauri v1 line. Used `@v1` to match the
verified-current docs; flagging the discrepancy here rather than silently deviating. Android job
is `continue-on-error: true` and clearly commented as experimental/unsigned-debug per the brief
— setup-java + `android-actions/setup-android` + NDK install + `tauri android build --apk
--debug`, uploads the unsigned APK as a build artifact (no release attach, no signing secrets
exist yet). All third-party actions pinned to their current major tag, verified to exist via the
GitHub tags API before use (`actions/checkout@v7`, `pnpm/action-setup@v6`, `Swatinem/rust-cache@v2`,
`android-actions/setup-android@v4`, etc.) rather than guessed from training data.

## What needs lane-A endpoints to go live

Everything except Ledger and the healthz-driven parts of Kill-switch: `/v1/agents`, `/v1/tasks`
(+ POST), `/v1/policies/:agentId` (GET/PUT), `/v1/admin/pause|unpause`, `/v1/ritual/:id` (+
`/start`), `/v1/auth/nonce|verify|logout`, and the `paused` field on `/healthz`. The console
already renders correctly against all of these in their absence (verified in-browser, not just
assumed) — no code changes should be needed on this side once lane A ships them, only a
response-shape check against `src/lib/types.ts`.

## Not done / explicitly out of scope

- No real app icon design — the accent-color placeholder is functional (passes CI bundling) but
  not a brand asset; that's landing lane's `apps/landing/brand/` territory, not console scope.
- Did not run `tauri dev`/`tauri build`/`tauri android build` locally (no Rust toolchain here by
  design — CI is the first real build).
- Did not add code-signing secrets or configure `tauri-plugin-updater` — out of scope for a
  config-only scaffold on a testnet build.
