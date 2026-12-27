import { useState } from "react";
import { api } from "../lib/api";
import { usePolling } from "../hooks/usePolling";
import { ErrorNotice } from "../components/Notice";
import { useAuth } from "../state/AuthContext";

const POLL_MS = 5_000;

export function KillSwitch() {
  const auth = useAuth();
  const { data, error, refresh } = usePolling(() => api.getHealthz(), POLL_MS);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState<string>();

  const paused = data?.paused ?? false;
  const pausedKnown = data?.paused !== undefined;

  async function toggle() {
    setActing(true);
    setActionError(undefined);
    try {
      if (paused) await api.adminUnpause();
      else await api.adminPause();
      refresh();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setActing(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: "var(--text-xl)", marginTop: 0, marginBottom: "var(--space-5)" }}>Kill-switch</h1>

      {error && <ErrorNotice error={error} endpointHint="GET /healthz" />}

      <div className="panel">
        <div className="kill-switch-card">
          <div>
            <div className="text-tertiary" style={{ fontSize: "var(--text-xs)", marginBottom: "var(--space-2)" }}>
              GATEWAY PAYMENT STATE
            </div>
            <div className="kill-switch-state" data-paused={paused}>
              {pausedKnown ? (paused ? "PAUSED" : "LIVE") : "UNKNOWN"}
            </div>
            {!pausedKnown && (
              <div className="text-tertiary" style={{ fontSize: "var(--text-2xs)", marginTop: "var(--space-2)" }}>
                /healthz doesn't report `paused` yet — kill-switch state is unverifiable until it does.
              </div>
            )}
          </div>
          <div style={{ textAlign: "right" }}>
            {!auth.sessionAddress ? (
              <div className="notice">Admin sign-in required to pause/unpause.</div>
            ) : (
              <button
                className={paused ? "btn btn-primary" : "btn btn-danger"}
                onClick={() => void toggle()}
                disabled={acting}
              >
                {acting ? "Working…" : paused ? "Unpause" : "PAUSE (kill switch)"}
              </button>
            )}
            {actionError && (
              <div className="notice notice-error" style={{ marginTop: "var(--space-3)" }}>
                {actionError}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
