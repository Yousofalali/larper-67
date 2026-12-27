export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toLowerCase();
  return <span className={`badge badge-status-${normalized}`}>{status}</span>;
}

export function TestnetBadge() {
  return <span className="badge badge-testnet">TESTNET — Base Sepolia</span>;
}
