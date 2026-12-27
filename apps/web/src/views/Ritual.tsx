import { useState } from "react";
import { RITUAL_STEPS, RITUAL_TARGET_MS, type RitualStep } from "@larper67/protocol";
import { api } from "../lib/api";
import { basescanTx, formatDurationMs } from "../lib/format";
import type { RitualView } from "../lib/types";
import { ErrorNotice } from "../components/Notice";
import { useAuth } from "../state/AuthContext";

const STEP_LABELS: Record<RitualStep, string> = {
  born: "Born",
  erc8004_registered: "ERC-8004 registered",
  wallet_policy_bound: "Wallet + policy bound",
  first_settlement: "First settlement",
};

function mockRitual(): RitualView {
  const startedAt = Date.now() - 63_400;
  return {
    ritualId: "mock-replay",
    agentName: "demo-agent-01",
    startedAt,
    steps: [
      { step: "born", at: startedAt },
      { step: "erc8004_registered", at: startedAt + 14_200 },
      { step: "wallet_policy_bound", at: startedAt + 33_800 },
      {
        step: "first_settlement",
        at: startedAt + 63_400,
        txHash: "0xa1b2c3d4e5f60718293a4b5c6d7e8f90112233445566778899aabbccddeeff0",
      },
    ],
    elapsedMs: 63_400,
    under67: true,
  };
}

export function Ritual() {
  const auth = useAuth();
  const [ritualId, setRitualId] = useState("");
  const [ritual, setRitual] = useState<RitualView>();
  const [isMock, setIsMock] = useState(false);
  const [error, setError] = useState<unknown>();
  const [starting, setStarting] = useState(false);

  async function load(id: string) {
    setError(undefined);
    try {
      const data = await api.getRitual(id);
      setRitual(data);
      setIsMock(false);
    } catch (err) {
      setError(err);
    }
  }

  async function start() {
    setStarting(true);
    setError(undefined);
    try {
      const { ritualId: newId } = await api.startRitual();
      setRitualId(newId);
      await load(newId);
    } catch (err) {
      setError(err);
    } finally {
      setStarting(false);
    }
  }

  function loadMock() {
    setError(undefined);
    setRitual(mockRitual());
    setIsMock(true);
  }

  const trackMaxMs = ritual ? Math.max(ritual.elapsedMs, RITUAL_TARGET_MS) : RITUAL_TARGET_MS;
  const fillPct = ritual ? Math.min(100, (ritual.elapsedMs / trackMaxMs) * 100) : 0;
  const targetPct = (RITUAL_TARGET_MS / trackMaxMs) * 100;

  return (
    <div>
      <h1 style={{ fontSize: "var(--text-xl)", marginTop: 0, marginBottom: "var(--space-5)" }}>
        Ritual <span className="text-tertiary" style={{ fontSize: "var(--text-md)" }}>— 67 seconds, born to settled</span>
      </h1>

      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Replay a ritual</span>
        </div>
        <div className="panel-body">
          <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "flex-end", flexWrap: "wrap" }}>
            <div className="field" style={{ marginBottom: 0, flex: "1 1 220px" }}>
              <label htmlFor="ritual-id">Ritual ID</label>
              <input id="ritual-id" value={ritualId} onChange={(e) => setRitualId(e.target.value)} placeholder="ritual id" />
            </div>
            <button className="btn" type="button" onClick={() => void load(ritualId)} disabled={!ritualId.trim()}>
              Load
            </button>
            <button className="btn" type="button" onClick={loadMock}>
              Load mock replay
            </button>
            {auth.sessionAddress ? (
              <button className="btn btn-primary" type="button" onClick={() => void start()} disabled={starting}>
                {starting ? "Starting…" : "Start live ritual"}
              </button>
            ) : (
              <span className="text-tertiary" style={{ fontSize: "var(--text-2xs)" }}>
                Sign in to start a live ritual
              </span>
            )}
          </div>

          {error !== undefined && (
            <div style={{ marginTop: "var(--space-4)" }}>
              <ErrorNotice error={error} endpointHint="GET /v1/ritual/:id" />
            </div>
          )}

          {ritual && (
            <div style={{ marginTop: "var(--space-6)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <div>
                  <strong>{ritual.agentName}</strong>{" "}
                  <span className="text-tertiary mono" style={{ fontSize: "var(--text-2xs)" }}>
                    {ritual.ritualId}
                  </span>
                  {isMock && <span className="badge badge-status-pending" style={{ marginLeft: "var(--space-2)" }}>REPLAY (mock)</span>}
                </div>
                <div className="mono" style={{ fontSize: "var(--text-lg)", color: ritual.under67 ? "var(--color-status-settled)" : "var(--color-status-failed)" }}>
                  {formatDurationMs(ritual.elapsedMs)} {ritual.under67 ? "· under 67.000s" : "· over 67.000s"}
                </div>
              </div>

              <div className="ritual-track">
                <div className="ritual-track-fill" style={{ width: `${fillPct}%` }} />
                <div className="ritual-track-target" style={{ left: `${targetPct}%` }} title="67.000s target" />
              </div>

              <div className="ritual-steps">
                {RITUAL_STEPS.map((step) => {
                  const hit = ritual.steps.find((s) => s.step === step);
                  return (
                    <div key={step} className="ritual-step" data-hit={Boolean(hit)}>
                      <div className="ritual-step-label">{STEP_LABELS[step]}</div>
                      <div className="ritual-step-time">
                        {hit ? formatDurationMs(hit.at - ritual.startedAt) : "—"}
                      </div>
                      {hit?.txHash && (
                        <a className="tx-link" href={basescanTx(hit.txHash)} target="_blank" rel="noreferrer" style={{ fontSize: "var(--text-2xs)" }}>
                          tx
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
