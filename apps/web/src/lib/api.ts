import type {
  AdminPauseResponse,
  AgentsResponse,
  AuthNonceResponse,
  AuthVerifyResponse,
  CreateTaskInput,
  HealthzResponse,
  PolicyResponse,
  ReceiptsResponse,
  RitualStartResponse,
  RitualView,
  TaskResponse,
  TasksResponse,
} from "./types";
import type { PolicyRule } from "@larper67/protocol";

/**
 * Thrown by the data layer for both real API errors and "this route hasn't
 * been deployed by lane A yet" cases. `notLive` is a heuristic (network
 * failure or 404) — views use it to render a calm "not live yet" state
 * instead of a scary error box.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly notLive: boolean;

  constructor(message: string, status: number, notLive: boolean) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.notLive = notLive;
  }
}

export interface ApiClientOptions {
  /** "" = same-origin (dev: vite proxy to the live gateway; prod: gateway serves the SPA). */
  baseUrl?: string;
}

export function createApiClient(opts: ApiClientOptions = {}) {
  const baseUrl = opts.baseUrl ?? "";

  async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${baseUrl}${path}`, {
        ...init,
        credentials: "include",
        headers: { accept: "application/json", ...(init?.headers ?? {}) },
      });
    } catch {
      throw new ApiError(`network error reaching ${path} (gateway unreachable)`, 0, true);
    }
    if (res.status === 404) {
      throw new ApiError(`${path} — not live yet (404)`, 404, true);
    }
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new ApiError(`${path} → HTTP ${res.status}${body ? `: ${body.slice(0, 200)}` : ""}`, res.status, false);
    }
    if (res.status === 204) return undefined as T;
    return (await res.json()) as T;
  }

  return {
    getHealthz: () => apiFetch<HealthzResponse>("/healthz"),

    getReceipts: (params: { limit?: number; before?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.limit) q.set("limit", String(params.limit));
      if (params.before) q.set("before", params.before);
      const qs = q.toString();
      return apiFetch<ReceiptsResponse>(`/v1/receipts${qs ? `?${qs}` : ""}`);
    },

    getAgents: () => apiFetch<AgentsResponse>("/v1/agents"),

    getTasks: () => apiFetch<TasksResponse>("/v1/tasks"),

    createTask: (input: CreateTaskInput) =>
      apiFetch<TaskResponse>("/v1/tasks", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      }),

    getPolicy: (agentId: string) => apiFetch<PolicyResponse>(`/v1/policies/${encodeURIComponent(agentId)}`),

    putPolicy: (agentId: string, rule: Omit<PolicyRule, "agentId" | "updatedAt">) =>
      apiFetch<PolicyResponse>(`/v1/policies/${encodeURIComponent(agentId)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(rule),
      }),

    adminPause: () => apiFetch<AdminPauseResponse>("/v1/admin/pause", { method: "POST" }),

    adminUnpause: () => apiFetch<AdminPauseResponse>("/v1/admin/unpause", { method: "POST" }),

    getRitual: (id: string) => apiFetch<RitualView>(`/v1/ritual/${encodeURIComponent(id)}`),

    startRitual: () => apiFetch<RitualStartResponse>("/v1/ritual/start", { method: "POST" }),

    authNonce: () => apiFetch<AuthNonceResponse>("/v1/auth/nonce", { method: "POST" }),

    authVerify: (message: string, signature: string) =>
      apiFetch<AuthVerifyResponse>("/v1/auth/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message, signature }),
      }),

    authLogout: () => apiFetch<void>("/v1/auth/logout", { method: "POST" }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;

/** App-wide singleton — relative base, proxied to the live gateway in dev, same-origin in prod. */
export const api = createApiClient();
