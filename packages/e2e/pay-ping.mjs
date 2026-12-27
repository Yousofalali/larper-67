// Walking-skeleton pass criterion 2: pay the 402 and get a 200 with a real tx hash.
// Usage: LARPER67_PAYER_PK=0x… node pay-ping.mjs [url]
// Prints public data only (addresses, tx hashes) — never the key.
import { privateKeyToAccount } from "viem/accounts";
import { wrapFetchWithPayment, x402Client, decodePaymentResponseHeader } from "@x402/fetch";
import { ExactEvmScheme } from "@x402/evm/exact/client";

const url = process.argv[2] ?? "https://larper67-gateway.v-f91.workers.dev/v1/ping";
const pk = process.env.LARPER67_PAYER_PK;
if (!pk) {
  console.error("LARPER67_PAYER_PK not set");
  process.exit(2);
}

const account = privateKeyToAccount(pk);
console.log("payer:", account.address);

const client = new x402Client().register("eip155:84532", new ExactEvmScheme(account));
const fetchWithPay = wrapFetchWithPayment(fetch, client);

const res = await fetchWithPay(url);
console.log("status:", res.status);
console.log("body:", await res.text());

const settleHeader = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
if (settleHeader) {
  const settle = decodePaymentResponseHeader(settleHeader);
  console.log("settlement:", JSON.stringify(settle, null, 2));
  if (settle.transaction) {
    console.log(`basescan: https://sepolia.basescan.org/tx/${settle.transaction}`);
  }
}
process.exit(res.status === 200 ? 0 : 1);
