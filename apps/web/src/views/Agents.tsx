import { ADDRESSES } from "@larper67/protocol";
import { api } from "../lib/api";
import { basescanAddress, basescanNft, formatTimestamp, shortAddr } from "../lib/format";
import { usePolling } from "../hooks/usePolling";
import { EmptyState, ErrorNotice } from "../components/Notice";

const POLL_MS = 10_000;

export function Agents() {
  const { data, error } = usePolling(() => api.getAgents(), POLL_MS);

  return (
    <div>
      <h1 style={{ fontSize: "var(--text-xl)", marginTop: 0, marginBottom: "var(--space-5)" }}>Agents</h1>
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Registered agents</span>
        </div>
        <div className="panel-body">
          {error && <ErrorNotice error={error} endpointHint="GET /v1/agents" />}
          {!error && data && data.agents.length === 0 && <EmptyState>No agents registered yet.</EmptyState>}
          {!error && data && data.agents.length > 0 && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Address</th>
                  <th>Kind</th>
                  <th>ERC-8004 identity</th>
                  <th>Registered</th>
                </tr>
              </thead>
              <tbody>
                {data.agents.map((a) => (
                  <tr key={a.id}>
                    <td>{a.name}</td>
                    <td>
                      <a className="tx-link" href={basescanAddress(a.address)} target="_blank" rel="noreferrer">
                        {shortAddr(a.address)}
                      </a>
                    </td>
                    <td className="text-secondary">{a.kind}</td>
                    <td>
                      {a.erc8004TokenId ? (
                        <a
                          className="tx-link"
                          href={basescanNft(ADDRESSES.erc8004Identity, a.erc8004TokenId)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          #{a.erc8004TokenId}
                        </a>
                      ) : (
                        <span className="text-tertiary">unregistered</span>
                      )}
                    </td>
                    <td className="text-secondary">{formatTimestamp(a.createdAt)}</td>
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
