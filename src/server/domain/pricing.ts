const DEPOSIT_PERCENT = 30;

/** All money is in integer cents to avoid floating point drift. */
export function priceSession(hourlyRateCents: number, minutes: number) {
  const totalCents = Math.round((hourlyRateCents * minutes) / 60);
  const depositCents = Math.round((totalCents * DEPOSIT_PERCENT) / 100);
  return { totalCents, depositCents };
}
