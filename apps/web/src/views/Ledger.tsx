import { api } from "../lib/api";
import { basescanTx, formatTimestamp, formatUsdFromBaseUnits, shortAddr } from "../lib/format";
import { usePolling } from "../hooks/usePolling";
import { EmptyState, ErrorNotice } from "../components/Notice";
import { StatusBadge, TestnetBadge } from "../components/StatusBadge";

const POLL_MS = 5_000;
const LIMIT = 50;

export function Ledger() {
  const { data, error, loading } = usePolling(() => api.getReceipts({ limit: LIMIT }), POLL_MS);

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "var(--space-5)" }}>
        <h1 style={{ fontSize: "var(--text-xl)", margin: 0 }}>Ledger</h1>
        <TestnetBadge />
      </div>

      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Live x402 receipts</span>
          <span className="text-tertiary" style={{ fontSize: "var(--text-2xs)" }}>
            polling every {POLL_MS / 1000}s{loading ? " · refreshing…" : ""}
          </span>
        </div>
        <div className="panel-body">
          {error && <ErrorNotice error={error} endpointHint="GET /v1/receipts" />}
          {!error && data && data.receipts.length === 0 && <EmptyState>No settled receipts yet.</EmptyState>}
          {!error && data && data.receipts.length > 0 && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Route</th>
                  <th>Payer</th>
                  <th>Pay to</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Tx</th>
                </tr>
              </thead>
              <tbody>
                {data.receipts.map((r) => (
                  <tr key={r.id}>
                    <td className="text-secondary">{formatTimestamp(r.created_at)}</td>
                    <td>{r.route}</td>
                    <td title={r.payer}>{shortAddr(r.payer)}</td>
                    <td title={r.pay_to}>{shortAddr(r.pay_to)}</td>
                    <td className="amount">{formatUsdFromBaseUnits(r.amount)}</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      {r.tx_hash ? (
                        <a className="tx-link" href={basescanTx(r.tx_hash)} target="_blank" rel="noreferrer">
                          {shortAddr(r.tx_hash, 8, 6)}
                        </a>
                      ) : (
                        <span className="text-tertiary">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
