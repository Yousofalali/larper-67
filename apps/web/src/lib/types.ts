/**
 * View-layer response shapes. `/v1/receipts` + `/healthz` are LIVE and these
 * shapes are copied verbatim from apps/gateway/src/index.ts (verified via
 * curl 2026-07-16). Every other endpoint is stage 2A/2B (not deployed by
 * lane A yet) — those shapes are INFERRED from docs/API.md + the plural-key
 * pattern the live receipts route already uses (`{ receipts, explorer }`).
 * If lane A ships a different shape, only this file + lib/api.ts need edits.
 */
import type { AgentIdentity, PolicyRule, RitualStep, Task } from "@larper67/protocol";

export interface HealthzResponse {
  ok: boolean;
  service: string;
  network: string;
  facilitator: string;
  now: number;
  /** stage 2A addition — absent on the current live deploy. */
  paused?: boolean;
}

/** Exact row shape returned by GET /v1/receipts today (snake_case, live). */
export interface RawReceipt {
  id: string;
  payer: string;
  pay_to: string;
  asset: string;
  amount: string;
  network: string;
  tx_hash: string | null;
  route: string;
  status: string;
  created_at: number;
  settled_at: number | null;
}

export interface ReceiptsResponse {
  receipts: RawReceipt[];
  explorer: string;
}

export interface AgentsResponse {
  agents: AgentIdentity[];
}

export interface TasksResponse {
  tasks: Task[];
}

export interface CreateTaskInput {
  title: string;
  description: string;
  priceUsd: string;
  kind: "digital" | "physical";
}

export interface TaskResponse {
  task: Task;
}

export interface PolicyResponse {
  policy: PolicyRule;
}

export interface AdminPauseResponse {
  paused: boolean;
}

export interface AuthNonceResponse {
  nonce: string;
}

export interface AuthVerifyResponse {
  address: string;
}

export interface RitualStepView {
  step: RitualStep;
  at: number;
  txHash?: string;
}

export interface RitualView {
  ritualId: string;
  agentName: string;
  startedAt: number;
  steps: RitualStepView[];
  elapsedMs: number;
  under67: boolean;
}

export interface RitualStartResponse {
  ritualId: string;
}
