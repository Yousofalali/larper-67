/**
 * @larper67/protocol — the frozen seam.
 *
 * Types + constants ONLY. No zod, no runtime deps, no side effects.
 * (apps pin their own zod major — see DECISIONS.md "zod schism".)
 * Every lane imports from here; nothing here imports from a lane.
 */

// ---------------------------------------------------------------------------
// Chain + protocol constants (verified live 2026-07-16, Base Sepolia)
// ---------------------------------------------------------------------------

export const CHAIN = {
  caip2: "eip155:84532",
  id: 84532,
  name: "base-sepolia",
  rpcUrl: "https://sepolia.base.org",
  explorer: "https://sepolia.basescan.org",
} as const;

export const ADDRESSES = {
  /** USDC on Base Sepolia (EIP-3009 — buyer pays gasless via TransferWithAuthorization) */
  usdc: "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
  /** ERC-8004 Identity registry (official, verified non-empty code) */
  erc8004Identity: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
  /** ERC-8004 Reputation registry (official, verified non-empty code) */
  erc8004Reputation: "0x8004B663056A597Dffe9eCcC1965A193B7388713",
  /** ERC-8004 Validation registry is NOT deployed on 84532 — do not reference. */
  /** Safe 4337 Module v0.3.0 (wired-not-live: custody slot only, see DECISIONS.md) */
  safe4337Module: "0x75cf11467937ce3F2f357CE24ffc3DBF8fD5c226",
} as const;

export const FACILITATOR_URL_DEFAULT = "https://x402.org/facilitator";

/** USDC has 6 decimals; all amounts in this protocol are base-unit strings. */
export const USDC_DECIMALS = 6;

export const PING_PRICE_USD = "0.001";

// ---------------------------------------------------------------------------
// Entities
// ---------------------------------------------------------------------------

export type AgentKind = "demo" | "user" | "bridge" | "system";

export interface AgentIdentity {
  id: string;
  name: string;
  /** EOA or smart-account address (0x…) */
  address: string;
  kind: AgentKind;
  /** ERC-8004 Identity registry tokenId, once registered */
  erc8004TokenId?: string;
  /** tx hash of the ERC-8004 registration */
  registrationTx?: string;
  createdAt: number; // unix ms
}

export type ReceiptStatus = "quoted" | "verified" | "settled" | "failed";

export interface Receipt {
  id: string;
  kind: "x402";
  payer: string;
  payTo: string;
  /** asset contract address */
  asset: string;
  /** base units as decimal string (USDC: 6dp) */
  amount: string;
  /** CAIP-2 network id */
  network: string;
  txHash?: string;
  /** gateway route that was paid for, e.g. "GET /v1/ping" */
  route: string;
  status: ReceiptStatus;
  taskId?: string;
  agentId?: string;
  createdAt: number;
  settledAt?: number;
}

export type TaskStatus =
  | "open"
  | "claimed"
  | "dispatched"
  | "proof_submitted"
  | "settled"
  | "disputed"
  | "cancelled";

export type TaskKind = "digital" | "physical";

export interface Task {
  id: string;
  title: string;
  description: string;
  /** USD price as decimal string, e.g. "0.05" */
  priceUsd: string;
  status: TaskStatus;
  kind: TaskKind;
  createdBy: string;
  claimedBy?: string;
  receiptId?: string;
  proofId?: string;
  /** on-chain escrow id (LarperEscrow), when escrowed */
  escrowId?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CompletionProof {
  id: string;
  taskId: string;
  /** sha256 hex of the raw proof artifact */
  sha256: string;
  /** R2 object key under the MEDIA bucket */
  r2Key: string;
  mime: string;
  gps?: { lat: number; lon: number };
  note?: string;
  submittedBy: string;
  createdAt: number;
}

/** Deterministic, non-LLM policy. Enforced by the interceptor BEFORE any settle. */
export interface PolicyRule {
  agentId: string;
  /** max USDC base units per single payment */
  maxPerTx: string;
  /** max USDC base units per rolling UTC day */
  maxPerDay: string;
  /** null = any recipient */
  allowedRecipients: string[] | null;
  /** null = any route */
  allowedRoutes: string[] | null;
  /** UTC hours [start, end) during which the agent may pay; null = always */
  activeHoursUtc: { start: number; end: number } | null;
  enabled: boolean;
  updatedAt: number;
}

/** AP2-shaped mandate slot (authorization envelope; X402 settles, AP2 authorizes). */
export interface Mandate {
  id: string;
  agentId: string;
  kind: "intent" | "cart" | "payment";
  /** JSON-serializable constraint payload (AP2 VC shape when the adapter lands) */
  constraints: Record<string, unknown>;
  signature?: string;
  createdAt: number;
}

// ---------------------------------------------------------------------------
// Phase machine (dossier §5 / §Recommendations — hard gates are law)
// ---------------------------------------------------------------------------

export type Phase =
  | "phase1_foundation"
  | "phase2_content"
  | "phase3_arena"
  | "phase4_swarm"
  | "phase5_physical";

export interface PhaseGate {
  enabled: boolean;
  /** human-readable reason the gate exists; shown honestly in UI */
  gate: string;
}

/** Compile-time defaults. Runtime overrides live in D1 `phase_flags`, admin-gated. */
export const PHASE_GATES: Record<Phase, PhaseGate> = {
  phase1_foundation: { enabled: true, gate: "live on Base Sepolia" },
  phase2_content: {
    enabled: true,
    gate: "C2PA marking + platform AI-label mandatory on every artifact (EU AI Act Art. 50)",
  },
  phase3_arena: {
    enabled: false,
    gate: "V-only decision: MiCA CASP authorization or EU geofence required before any financial arena",
  },
  phase4_swarm: { enabled: true, gate: "testnet demo swarm only; reputation-gated hiring" },
  phase5_physical: {
    enabled: true,
    gate: "simulated dispatch adapter only; real STEADYWRK ops dispatch = V go",
  },
};

// ---------------------------------------------------------------------------
// PaymentProvider seam (dossier §1 — swappable rail abstraction)
// ---------------------------------------------------------------------------

export interface PaymentQuote {
  /** base-unit amount */
  amount: string;
  asset: string;
  network: string;
  payTo: string;
  route: string;
  /** provider-specific requirements blob passed through to the client (x402: accepts[]) */
  requirements: Record<string, unknown>;
}

export interface SettlementResult {
  ok: boolean;
  txHash?: string;
  payer?: string;
  error?: string;
}

/**
 * Provider contract: X402Provider is the default; AP2MandateWrapper and
 * MPPProvider are slots (NOT implemented — do not fake them as live).
 */
export interface PaymentProvider {
  readonly id: "x402" | "ap2" | "mpp";
  quote(route: string, priceUsd: string): Promise<PaymentQuote>;
  verify(paymentHeader: string, quote: PaymentQuote): Promise<{ ok: boolean; payer?: string; error?: string }>;
  settle(paymentHeader: string, quote: PaymentQuote): Promise<SettlementResult>;
  receipt(settlement: SettlementResult, quote: PaymentQuote): Omit<Receipt, "id" | "createdAt">;
}

// ---------------------------------------------------------------------------
// Protocol events (the live feed the landing + console render)
// ---------------------------------------------------------------------------

export type ProtocolEvent =
  | { type: "agent_registered"; agent: AgentIdentity }
  | { type: "receipt_settled"; receipt: Receipt }
  | { type: "task_created"; task: Task }
  | { type: "task_dispatched"; task: Task }
  | { type: "proof_submitted"; proof: CompletionProof; task: Task }
  | { type: "reputation_feedback"; agentId: string; taskId: string; txHash: string }
  | { type: "pause_changed"; paused: boolean; by: string }
  | { type: "ritual_started"; ritualId: string; agentName: string; startedAt: number }
  | {
      type: "ritual_step";
      ritualId: string;
      step: RitualStep;
      at: number;
      txHash?: string;
    }
  | { type: "ritual_completed"; ritualId: string; elapsedMs: number; under67: boolean };

/** The 67-seconds ritual: agent born → registered → wallet+policy → first settlement. */
export type RitualStep = "born" | "erc8004_registered" | "wallet_policy_bound" | "first_settlement";

export const RITUAL_TARGET_MS = 67_000;

export const RITUAL_STEPS: readonly RitualStep[] = [
  "born",
  "erc8004_registered",
  "wallet_policy_bound",
  "first_settlement",
] as const;

// ---------------------------------------------------------------------------
// Env / binding names (documented in docs/ENV.md — keep in sync)
// ---------------------------------------------------------------------------

export const ENV_VAR_NAMES = [
  "PAYMENT_NETWORK",
  "FACILITATOR_URL",
  "USDC_ADDRESS",
  "PAY_TO_ADDRESS",
  "ERC8004_IDENTITY",
  "ERC8004_REPUTATION",
  "ESCROW_ADDRESS",
] as const;

export const SECRET_NAMES = ["SESSION_SECRET"] as const;

export const BINDING_NAMES = ["DB", "MEDIA"] as const;
