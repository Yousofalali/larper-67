import { createSiweMessage } from "viem/siwe";
import { CHAIN } from "@larper67/protocol";
import { api } from "./api";
import { connectWallet, signMessage } from "./wallet";

/**
 * Full SIWE round trip: connect wallet → GET nonce → sign EIP-4361 message →
 * POST verify (sets the session cookie). Throws ApiError with `notLive` set
 * if /v1/auth/* hasn't been deployed by the gateway lane yet.
 */
export async function siweLogin(): Promise<{ address: string }> {
  const address = await connectWallet();
  const { nonce } = await api.authNonce();
  const message = createSiweMessage({
    address,
    chainId: CHAIN.id,
    domain: window.location.host,
    nonce,
    uri: window.location.origin,
    version: "1",
    statement: "Sign in to the larper67 console.",
  });
  const signature = await signMessage(address, message);
  const result = await api.authVerify(message, signature);
  return result;
}

export async function siweLogout(): Promise<void> {
  await api.authLogout();
}
