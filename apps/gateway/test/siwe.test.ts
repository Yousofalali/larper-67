import { describe, expect, it } from "vitest";
import { createSiweMessage, generateSiweNonce } from "viem/siwe";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { verifySiweLogin } from "../src/auth";

const DOMAIN = "127.0.0.1:8791";
const CHAIN_ID = 84532;

async function signedLogin(overrides: Partial<Parameters<typeof createSiweMessage>[0]> = {}) {
  const account = privateKeyToAccount(generatePrivateKey());
  const nonce = generateSiweNonce();
  const message = createSiweMessage({
    address: account.address,
    chainId: CHAIN_ID,
    domain: DOMAIN,
    nonce,
    uri: `http://${DOMAIN}`,
    version: "1",
    ...overrides,
  });
  const signature = await account.signMessage({ message });
  return { account, nonce, message, signature };
}

describe("verifySiweLogin", () => {
  it("accepts a well-formed signed message and lowercases the address", async () => {
    const { account, nonce, message, signature } = await signedLogin();
    const res = await verifySiweLogin({
      message,
      signature,
      expectedDomain: DOMAIN,
      expectedChainId: CHAIN_ID,
    });
    expect(res).toEqual({ ok: true, address: account.address.toLowerCase(), nonce });
  });

  it("rejects a signature from a different key", async () => {
    const { message } = await signedLogin();
    const other = privateKeyToAccount(generatePrivateKey());
    const forged = await other.signMessage({ message });
    const res = await verifySiweLogin({
      message,
      signature: forged,
      expectedDomain: DOMAIN,
      expectedChainId: CHAIN_ID,
    });
    expect(res).toEqual({ ok: false, error: "bad_signature" });
  });

  it("rejects a domain mismatch", async () => {
    const { message, signature } = await signedLogin();
    const res = await verifySiweLogin({
      message,
      signature,
      expectedDomain: "evil.example",
      expectedChainId: CHAIN_ID,
    });
    expect(res).toEqual({ ok: false, error: "invalid_siwe_fields" });
  });

  it("rejects the wrong chain", async () => {
    const { message, signature } = await signedLogin({ chainId: 1 });
    const res = await verifySiweLogin({
      message,
      signature,
      expectedDomain: DOMAIN,
      expectedChainId: CHAIN_ID,
    });
    expect(res).toEqual({ ok: false, error: "wrong_chain" });
  });

  it("rejects an expired message", async () => {
    const { message, signature } = await signedLogin({
      expirationTime: new Date(Date.now() - 60_000),
    });
    const res = await verifySiweLogin({
      message,
      signature,
      expectedDomain: DOMAIN,
      expectedChainId: CHAIN_ID,
    });
    expect(res).toEqual({ ok: false, error: "invalid_siwe_fields" });
  });

  it("rejects garbage input", async () => {
    const res = await verifySiweLogin({
      message: "not a siwe message",
      signature: "0x00",
      expectedDomain: DOMAIN,
      expectedChainId: CHAIN_ID,
    });
    expect(res.ok).toBe(false);
  });
});
