const DEPOSIT_PERCENT = 30;

/**
 * All money is in integer cents to avoid floating point drift.
 * The browser uses this to show the price; the server's result is the one charged.
 */
export function priceSession(hourlyRateCents: number, minutes: number) {
  const totalCents = Math.round((hourlyRateCents * minutes) / 60);
  // At least one cent, because a card charge cannot be zero.
  const depositCents = Math.max(1, Math.round((totalCents * DEPOSIT_PERCENT) / 100));
  return { totalCents, depositCents };
}
