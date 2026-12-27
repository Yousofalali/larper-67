import { CHAIN, USDC_DECIMALS } from "@larper67/protocol";

/** Base-unit string (USDC has 6dp) → "$0.0010"-style display string. */
export function formatUsdFromBaseUnits(amount: string | number | null | undefined): string {
  if (amount === null || amount === undefined) return "—";
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  const usd = n / 10 ** USDC_DECIMALS;
  const decimals = usd !== 0 && usd < 0.01 ? 4 : 2;
  return `$${usd.toFixed(decimals)}`;
}

export function shortAddr(addr: string | null | undefined, lead = 6, tail = 4): string {
  if (!addr) return "—";
  if (addr.length <= lead + tail + 2) return addr;
  return `${addr.slice(0, lead)}…${addr.slice(-tail)}`;
}

export function basescanTx(hash: string): string {
  return `${CHAIN.explorer}/tx/${hash}`;
}

export function basescanAddress(addr: string): string {
  return `${CHAIN.explorer}/address/${addr}`;
}

export function basescanNft(contract: string, tokenId: string): string {
  return `${CHAIN.explorer}/nft/${contract}/${tokenId}`;
}

export function formatTimestamp(ms: number | null | undefined): string {
  if (!ms) return "—";
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function formatDurationMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(3)}s`;
}

/** USD decimal string ("0.05") → USDC base-unit string ("50000"), for PolicyRule caps. */
export function usdToBaseUnits(usd: string): string {
  const n = Number(usd);
  if (!Number.isFinite(n) || n < 0) return "0";
  return String(Math.round(n * 10 ** USDC_DECIMALS));
}

/** USDC base-unit string → USD decimal string, for editing PolicyRule caps. */
export function baseUnitsToUsd(base: string): string {
  const n = Number(base);
  if (!Number.isFinite(n)) return "0";
  return (n / 10 ** USDC_DECIMALS).toString();
}
