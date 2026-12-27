import { useState, type FormEvent } from "react";
import type { CreateTaskInput } from "../lib/types";
import { api } from "../lib/api";
import { formatTimestamp } from "../lib/format";
import { usePolling } from "../hooks/usePolling";
import { EmptyState, ErrorNotice } from "../components/Notice";
import { StatusBadge } from "../components/StatusBadge";
import { useAuth } from "../state/AuthContext";

const POLL_MS = 10_000;

const EMPTY_FORM: CreateTaskInput = { title: "", description: "", priceUsd: "0.01", kind: "digital" };

export function Tasks() {
  const auth = useAuth();
  const { data, error, refresh } = usePolling(() => api.getTasks(), POLL_MS);
  const [form, setForm] = useState<CreateTaskInput>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSubmitError(undefined);
    try {
      await api.createTask(form);
      setForm(EMPTY_FORM);
      refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to create task.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: "var(--text-xl)", marginTop: 0, marginBottom: "var(--space-5)" }}>Tasks</h1>

      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Marketplace</span>
        </div>
        <div className="panel-body">
          {error && <ErrorNotice error={error} endpointHint="GET /v1/tasks" />}
          {!error && data && data.tasks.length === 0 && <EmptyState>No open tasks.</EmptyState>}
          {!error && data && data.tasks.length > 0 && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Kind</th>
                  <th>Price</th>
                  <th>Status</th>
                  <th>Created</th>
                </tr>
              </thead>
              <tbody>
                {data.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>{t.title}</td>
                    <td className="text-secondary">{t.kind}</td>
                    <td className="amount">${t.priceUsd}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="text-secondary">{formatTimestamp(t.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Create task</span>
        </div>
        <div className="panel-body">
          {!auth.sessionAddress ? (
            <div className="notice">Sign in with Ethereum (top right) to create a task — this route is session-gated.</div>
          ) : (
            <form onSubmit={onSubmit} style={{ maxWidth: 480 }}>
              <div className="field">
                <label htmlFor="task-title">Title</label>
                <input
                  id="task-title"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Verify a site check"
                />
              </div>
              <div className="field">
                <label htmlFor="task-description">Description</label>
                <textarea
                  id="task-description"
                  required
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="task-price">Price (USD)</label>
                <input
                  id="task-price"
                  required
                  inputMode="decimal"
                  value={form.priceUsd}
                  onChange={(e) => setForm({ ...form, priceUsd: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="task-kind">Kind</label>
                <select
                  id="task-kind"
                  value={form.kind}
                  onChange={(e) => setForm({ ...form, kind: e.target.value as CreateTaskInput["kind"] })}
                >
                  <option value="digital">digital</option>
                  <option value="physical">physical</option>
                </select>
              </div>
              {submitError && <div className="notice notice-error" style={{ marginBottom: "var(--space-4)" }}>{submitError}</div>}
              <button className="btn btn-primary" type="submit" disabled={submitting}>
                {submitting ? "Creating…" : "Create task"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
