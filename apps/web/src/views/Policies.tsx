import { useEffect, useState } from "react";
import type { PolicyRule } from "@larper67/protocol";
import { api } from "../lib/api";
import { baseUnitsToUsd, usdToBaseUnits } from "../lib/format";
import { ErrorNotice } from "../components/Notice";
import { useAuth } from "../state/AuthContext";

type FormState = {
  maxPerTxUsd: string;
  maxPerDayUsd: string;
  allowedRecipients: string; // comma-separated, blank = any
  allowedRoutes: string; // comma-separated, blank = any
  activeHoursStart: string; // blank = always
  activeHoursEnd: string;
  enabled: boolean;
};

function ruleToForm(rule: PolicyRule): FormState {
  return {
    maxPerTxUsd: baseUnitsToUsd(rule.maxPerTx),
    maxPerDayUsd: baseUnitsToUsd(rule.maxPerDay),
    allowedRecipients: rule.allowedRecipients?.join(", ") ?? "",
    allowedRoutes: rule.allowedRoutes?.join(", ") ?? "",
    activeHoursStart: rule.activeHoursUtc ? String(rule.activeHoursUtc.start) : "",
    activeHoursEnd: rule.activeHoursUtc ? String(rule.activeHoursUtc.end) : "",
    enabled: rule.enabled,
  };
}

function splitList(v: string): string[] | null {
  const items = v
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? items : null;
}

export function Policies() {
  const auth = useAuth();
  const [agentId, setAgentId] = useState("");
  const [loadedAgentId, setLoadedAgentId] = useState<string>();
  const [form, setForm] = useState<FormState>();
  const [error, setError] = useState<unknown>();
  const [saving, setSaving] = useState(false);
  const [saveOk, setSaveOk] = useState(false);

  useEffect(() => {
    setSaveOk(false);
  }, [agentId]);

  async function load() {
    if (!agentId.trim()) return;
    setError(undefined);
    setForm(undefined);
    try {
      const { policy } = await api.getPolicy(agentId.trim());
      setForm(ruleToForm(policy));
      setLoadedAgentId(agentId.trim());
    } catch (err) {
      setError(err);
    }
  }

  async function save() {
    if (!form || !loadedAgentId) return;
    setSaving(true);
    setSaveOk(false);
    setError(undefined);
    try {
      await api.putPolicy(loadedAgentId, {
        maxPerTx: usdToBaseUnits(form.maxPerTxUsd),
        maxPerDay: usdToBaseUnits(form.maxPerDayUsd),
        allowedRecipients: splitList(form.allowedRecipients),
        allowedRoutes: splitList(form.allowedRoutes),
        activeHoursUtc:
          form.activeHoursStart !== "" && form.activeHoursEnd !== ""
            ? { start: Number(form.activeHoursStart), end: Number(form.activeHoursEnd) }
            : null,
        enabled: form.enabled,
      });
      setSaveOk(true);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: "var(--text-xl)", marginTop: 0, marginBottom: "var(--space-5)" }}>Policies</h1>

      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Per-agent policy editor</span>
        </div>
        <div className="panel-body">
          {!auth.sessionAddress && (
            <div className="notice" style={{ marginBottom: "var(--space-4)" }}>
              Sign in with Ethereum to load or edit policies — this route is session-gated.
            </div>
          )}
          <div className="field" style={{ maxWidth: 420 }}>
            <label htmlFor="policy-agent-id">Agent ID</label>
            <div style={{ display: "flex", gap: "var(--space-2)" }}>
              <input
                id="policy-agent-id"
                value={agentId}
                onChange={(e) => setAgentId(e.target.value)}
                placeholder="agent id (see Agents view)"
              />
              <button className="btn" type="button" onClick={() => void load()} disabled={!agentId.trim()}>
                Load
              </button>
            </div>
          </div>

          {error !== undefined && (
            <ErrorNotice error={error} endpointHint={`GET/PUT /v1/policies/${agentId || ":agentId"}`} />
          )}

          {form && loadedAgentId && (
            <div style={{ maxWidth: 480, marginTop: "var(--space-4)" }}>
              <div className="field">
                <label htmlFor="policy-max-tx">Max per transaction (USD)</label>
                <input
                  id="policy-max-tx"
                  inputMode="decimal"
                  value={form.maxPerTxUsd}
                  onChange={(e) => setForm({ ...form, maxPerTxUsd: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="policy-max-day">Max per rolling UTC day (USD)</label>
                <input
                  id="policy-max-day"
                  inputMode="decimal"
                  value={form.maxPerDayUsd}
                  onChange={(e) => setForm({ ...form, maxPerDayUsd: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="policy-recipients">Allowed recipients (comma-separated, blank = any)</label>
                <input
                  id="policy-recipients"
                  value={form.allowedRecipients}
                  onChange={(e) => setForm({ ...form, allowedRecipients: e.target.value })}
                  placeholder="0xabc…, 0xdef…"
                />
              </div>
              <div className="field">
                <label htmlFor="policy-routes">Allowed routes (comma-separated, blank = any)</label>
                <input
                  id="policy-routes"
                  value={form.allowedRoutes}
                  onChange={(e) => setForm({ ...form, allowedRoutes: e.target.value })}
                  placeholder="GET /v1/ping"
                />
              </div>
              <div className="field">
                <label>Active hours (UTC, blank = always)</label>
                <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
                  <input
                    aria-label="start hour"
                    style={{ width: 80 }}
                    inputMode="numeric"
                    value={form.activeHoursStart}
                    onChange={(e) => setForm({ ...form, activeHoursStart: e.target.value })}
                    placeholder="0"
                  />
                  <span className="text-tertiary">to</span>
                  <input
                    aria-label="end hour"
                    style={{ width: 80 }}
                    inputMode="numeric"
                    value={form.activeHoursEnd}
                    onChange={(e) => setForm({ ...form, activeHoursEnd: e.target.value })}
                    placeholder="24"
                  />
                </div>
              </div>
              <div className="checkbox-row" style={{ marginBottom: "var(--space-5)" }}>
                <input
                  id="policy-enabled"
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                />
                <label htmlFor="policy-enabled">Policy enabled</label>
              </div>
              {saveOk && <div className="notice" style={{ marginBottom: "var(--space-4)" }}>Saved.</div>}
              <button className="btn btn-primary" type="button" onClick={() => void save()} disabled={saving}>
                {saving ? "Saving…" : "Save policy"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
