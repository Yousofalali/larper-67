import type {
  PaymentProvider,
  PaymentQuote,
  Receipt,
  SettlementResult,
} from "@larper67/protocol";

/**
 * AP2 and MPP are SLOTS, not rails. These stubs exist so the seam compiles and
 * routing code can enumerate providers — every call throws. Do NOT fake them as
 * live (testnet honesty, DECISIONS.md).
 */
export class ProviderNotLiveError extends Error {
  constructor(providerId: string) {
    super(`payment provider "${providerId}" is not live — typed stub only (see DECISIONS.md)`);
    this.name = "ProviderNotLiveError";
  }
}

abstract class NotLiveProvider implements PaymentProvider {
  abstract readonly id: "x402" | "ap2" | "mpp";

  quote(_route: string, _priceUsd: string): Promise<PaymentQuote> {
    throw new ProviderNotLiveError(this.id);
  }

  verify(
    _paymentHeader: string,
    _quote: PaymentQuote,
  ): Promise<{ ok: boolean; payer?: string; error?: string }> {
    throw new ProviderNotLiveError(this.id);
  }

  settle(_paymentHeader: string, _quote: PaymentQuote): Promise<SettlementResult> {
    throw new ProviderNotLiveError(this.id);
  }

  receipt(_settlement: SettlementResult, _quote: PaymentQuote): Omit<Receipt, "id" | "createdAt"> {
    throw new ProviderNotLiveError(this.id);
  }
}

/** AP2 authorization envelope slot — X402 settles, AP2 authorizes (protocol Mandate shape). */
export class AP2MandateWrapper extends NotLiveProvider {
  readonly id = "ap2" as const;
}

/** MPP slot. */
export class MPPProvider extends NotLiveProvider {
  readonly id = "mpp" as const;
}
