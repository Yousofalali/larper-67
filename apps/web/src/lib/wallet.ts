import { getAddress } from "viem";

/** Minimal EIP-1193 surface — enough for connect + personal_sign, no wagmi. */
export interface Eip1193Provider {
  request<T = unknown>(args: { method: string; params?: unknown[] }): Promise<T>;
  on?(event: string, handler: (...args: unknown[]) => void): void;
  removeListener?(event: string, handler: (...args: unknown[]) => void): void;
}

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export function getInjectedProvider(): Eip1193Provider | undefined {
  return typeof window === "undefined" ? undefined : window.ethereum;
}

export function hasInjectedWallet(): boolean {
  return getInjectedProvider() !== undefined;
}

export async function connectWallet(): Promise<`0x${string}`> {
  const provider = getInjectedProvider();
  if (!provider) {
    throw new Error("No injected wallet found — install MetaMask or another EIP-1193 wallet.");
  }
  const accounts = await provider.request<string[]>({ method: "eth_requestAccounts" });
  const first = accounts[0];
  if (!first) throw new Error("Wallet returned no accounts.");
  return getAddress(first);
}

export async function getConnectedAddress(): Promise<`0x${string}` | undefined> {
  const provider = getInjectedProvider();
  if (!provider) return undefined;
  const accounts = await provider.request<string[]>({ method: "eth_accounts" });
  const first = accounts[0];
  return first ? getAddress(first) : undefined;
}

export async function signMessage(address: `0x${string}`, message: string): Promise<string> {
  const provider = getInjectedProvider();
  if (!provider) throw new Error("No injected wallet found.");
  return provider.request<string>({ method: "personal_sign", params: [message, address] });
}

export function onAccountsChanged(handler: (accounts: string[]) => void): () => void {
  const provider = getInjectedProvider();
  if (!provider?.on) return () => {};
  const listener = (...args: unknown[]) => handler(args[0] as string[]);
  provider.on("accountsChanged", listener);
  return () => provider.removeListener?.("accountsChanged", listener);
}
