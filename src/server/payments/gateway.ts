import { randomUUID } from "node:crypto";

export type Card = { number: string; expiry: string; cvc: string };

export type ChargeResult = { ok: true; providerRef: string } | { ok: false; reason: string };

/**
 * The only things booking rules need from a payment provider. A real integration would
 * collect card details in the provider's own fields and pass a token here instead.
 */
export interface PaymentGateway {
  charge(input: { amountCents: number; card: Card }): Promise<ChargeResult>;
  refund(input: { providerRef: string; amountCents: number }): Promise<{ providerRef: string }>;
}

export const TEST_CARDS = { success: "4242424242424242", declined: "4000000000000002" };

/** Fake provider (ASSUMPTIONS C7). It accepts only test cards, so real ones are never taken. */
export const mockGateway: PaymentGateway = {
  async charge({ card }) {
    if (card.number === TEST_CARDS.success) return { ok: true, providerRef: `mock_ch_${randomUUID()}` };
    if (card.number === TEST_CARDS.declined) return { ok: false, reason: "Your card was declined" };
    return { ok: false, reason: "This demo only accepts test cards" };
  },
  async refund() {
    return { providerRef: `mock_re_${randomUUID()}` };
  },
};
