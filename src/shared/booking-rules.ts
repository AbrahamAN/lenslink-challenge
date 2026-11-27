/** Slot rules from ASSUMPTIONS C11. */
export const SLOT_STEP_MINUTES = 30;
export const MIN_NOTICE_HOURS = 24;
export const BOOKING_HORIZON_DAYS = 60;

/** The deposit is refunded only if at least this much time remains (ASSUMPTIONS C8). */
export const REFUND_WINDOW_HOURS = 48;

export const isInsideRefundWindow = (startsAt: Date, now = new Date()) =>
  startsAt.getTime() - now.getTime() < REFUND_WINDOW_HOURS * 60 * 60 * 1000;
