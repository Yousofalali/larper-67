import { useAuth } from "../state/AuthContext";
import { shortAddr } from "../lib/format";

export function ConnectWallet() {
  const auth = useAuth();

  if (!auth.hasWallet) {
    return <span className="text-tertiary" style={{ fontSize: "var(--text-xs)" }}>No injected wallet detected</span>;
  }

  if (auth.sessionAddress) {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <span className="mono text-secondary" style={{ fontSize: "var(--text-xs)" }}>
          {shortAddr(auth.sessionAddress)}
        </span>
        <button className="btn" onClick={() => void auth.logout()} disabled={auth.loading}>
          Logout
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
      {auth.walletAddress && (
        <span className="mono text-tertiary" style={{ fontSize: "var(--text-xs)" }}>
          {shortAddr(auth.walletAddress)}
        </span>
      )}
      <button className="btn btn-primary" onClick={() => void auth.login()} disabled={auth.loading}>
        {auth.loading ? "Signing…" : "Sign in with Ethereum"}
      </button>
      {auth.error && (
        <span className="text-tertiary" style={{ fontSize: "var(--text-2xs)", maxWidth: 220 }}>
          {auth.error}
        </span>
      )}
    </div>
  );
}
