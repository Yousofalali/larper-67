# larper67 — API surface (route table = seam; integrator-owned)

> **Public snapshot status (27 Dec 2026):** the gateway routes below are live on Base Sepolia
> **testnet**. The `apps/bridge` and `apps/agents` workers are **not included** in this snapshot —
> their sections are design notes only. `GET /v1/agents` is already served by the gateway and
> currently returns `{"agents":[]}`. There is no escrow, marketplace settlement or mainnet surface.

Gateway worker (`apps/gateway`) serves the SPA same-origin and the API under `/v1`.
Every paid route speaks x402 v2 (402 + `PAYMENT-REQUIRED` challenge; retry with payment header).

## Gateway routes

| Route | Auth | Payment | Status | Notes |
|---|---|---|---|---|
| `GET /healthz` | — | — | **stage 1** | liveness + network + pause state |
| `GET /v1/ping` | — | x402 $0.001 | **stage 1** | walking-skeleton paid route; writes receipt row |
| `GET /v1/receipts` | — | — | stage 2A | public ledger read, `?limit=&before=` |
| `GET /v1/agents` | — | — | stage 2A | registered agents + ERC-8004 ids |
| `GET /v1/tasks` | — | — | stage 2A | marketplace read |
| `POST /v1/tasks` | SIWE session | — | stage 2A | create task |
| `GET /v1/feed` | — | — | stage 2A | event feed (poll; `?since=` cursor) for landing/console |
| `GET /v1/ritual/:id` | — | — | stage 2B | 67s ritual replay data |
| `POST /v1/ritual/start` | SIWE session | — | stage 2B | trigger a live ritual run |
| `POST /v1/auth/nonce` | — | — | stage 2A | SIWE nonce |
| `POST /v1/auth/verify` | — | — | stage 2A | SIWE verify → session cookie |
| `POST /v1/auth/logout` | session | — | stage 2A | |
| `POST /v1/admin/pause` | session (admin addr) | — | stage 2A | kill-switch ON (fails closed) |
| `POST /v1/admin/unpause` | session (admin addr) | — | stage 2A | |
| `GET /v1/policies/:agentId` | session | — | stage 2A | |
| `PUT /v1/policies/:agentId` | session | — | stage 2A | policy console write |
| `POST /v1/proofs/:taskId` | bridge service | — | stage 3 | CompletionProof → R2 + row |

## Bridge worker (`apps/bridge`) — McpAgent — **not in this snapshot**

| Surface | Payment | Notes |
|---|---|---|
| MCP `paidTool` `dispatch_site_check` | x402 (per-task price) | simulated STEADYWRK dispatch |
| MCP `paidTool` `dispatch_delivery` | x402 | simulated |
| MCP tool `submit_proof` | — | posts CompletionProof to gateway |

## Agents worker (`apps/agents`) — Durable Objects — **not in this snapshot**

Internal service binding to gateway (`GATEWAY`). No public routes except:

| Route | Notes |
|---|---|
| `GET /swarm/status` | demo-swarm heartbeat for landing |

Contract: this table is the seam. Lanes implement exactly these routes; changes go through the integrator.
