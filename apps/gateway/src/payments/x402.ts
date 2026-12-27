import { HTTPFacilitatorClient, x402ResourceServer } from "@x402/core/server";
import type { BeforeSettleHook } from "@x402/core/server";
import { decodePaymentSignatureHeader } from "@x402/core/http";
import { ExactEvmScheme } from "@x402/evm/exact/server";
import { paymentMiddleware } from "@x402/hono";
import type { Network } from "@x402/hono";
import type { MiddlewareHandler } from "hono";
import type {
  PaymentProvider,
  PaymentQuote,
  Receipt,
  SettlementResult,
} from "@larper67/protocol";
import { USDC_DECIMALS } from "@larper67/protocol";

/** "$0.001" is float-hostile — convert a USD decimal string to base units exactly. */
export function usdToBaseUnits(priceUsd: string, decimals: number = USDC_DECIMALS): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(priceUsd.trim());
  if (!m) throw new Error(`invalid USD amount: ${priceUsd}`);
  const whole = m[1] ?? "0";
  const frac = (m[2] ?? "").slice(0, decimals).padEnd(decimals, "0");
  const units = BigInt(whole) * 10n ** BigInt(decimals) + BigInt(frac === "" ? "0" : frac);
  return units.toString();
}

export interface X402ProviderConfig {
  facilitatorUrl: string;
  network: Network;
  payTo: string;
  /** USDC contract address on the configured network */
  asset: string;
  /** seconds a payment authorization stays valid; x402 default territory */
  maxTimeoutSeconds?: number;
}

type Requirements = Parameters<HTTPFacilitatorClient["verify"]>[1];

/**
 * The live rail. Wraps the proven Stage-1 wiring (HTTPFacilitatorClient +
 * x402ResourceServer + ExactEvmScheme) behind the protocol PaymentProvider seam,
 * and still exposes the Hono middleware path for paid routes.
 */
export class X402Provider implements PaymentProvider {
  readonly id = "x402" as const;
  readonly server: x402ResourceServer;
  private readonly facilitator: HTTPFacilitatorClient;

  constructor(private readonly cfg: X402ProviderConfig) {
    this.facilitator = new HTTPFacilitatorClient({ url: cfg.facilitatorUrl });
    this.server = new x402ResourceServer(this.facilitator).register(
      cfg.network,
      new ExactEvmScheme(),
    );
  }

  /** Chainable hook pass-through (kill-switch wires here). */
  onBeforeSettle(hook: BeforeSettleHook): this {
    this.server.onBeforeSettle(hook);
    return this;
  }

  /** The proven request path: hand routes to @x402/hono against this provider's server. */
  middleware(routes: Parameters<typeof paymentMiddleware>[0]): MiddlewareHandler {
    return paymentMiddleware(routes, this.server);
  }

  private requirementsFor(quote: PaymentQuote): Requirements {
    return quote.requirements as unknown as Requirements;
  }

  async quote(route: string, priceUsd: string): Promise<PaymentQuote> {
    const amount = usdToBaseUnits(priceUsd);
    return {
      amount,
      asset: this.cfg.asset,
      network: this.cfg.network,
      payTo: this.cfg.payTo,
      route,
      requirements: {
        scheme: "exact",
        network: this.cfg.network,
        asset: this.cfg.asset,
        amount,
        payTo: this.cfg.payTo,
        maxTimeoutSeconds: this.cfg.maxTimeoutSeconds ?? 300,
        extra: {},
      },
    };
  }

  async verify(
    paymentHeader: string,
    quote: PaymentQuote,
  ): Promise<{ ok: boolean; payer?: string; error?: string }> {
    const payload = decodePaymentSignatureHeader(paymentHeader);
    const res = await this.facilitator.verify(payload, this.requirementsFor(quote));
    return { ok: res.isValid, payer: res.payer, error: res.invalidReason };
  }

  async settle(paymentHeader: string, quote: PaymentQuote): Promise<SettlementResult> {
    const payload = decodePaymentSignatureHeader(paymentHeader);
    const res = await this.facilitator.settle(payload, this.requirementsFor(quote));
    return { ok: res.success, txHash: res.transaction, payer: res.payer, error: res.errorReason };
  }

  receipt(settlement: SettlementResult, quote: PaymentQuote): Omit<Receipt, "id" | "createdAt"> {
    return {
      kind: "x402",
      payer: settlement.payer ?? "unknown",
      payTo: quote.payTo,
      asset: quote.asset,
      amount: quote.amount,
      network: quote.network,
      txHash: settlement.txHash,
      route: quote.route,
      status: settlement.ok ? "settled" : "failed",
      settledAt: settlement.ok ? Date.now() : undefined,
    };
  }
}
