export const ROLES = ["client", "photographer"] as const;
export type Role = (typeof ROLES)[number];

/** "Completed" is not stored: it is a confirmed booking whose end time has passed (ASSUMPTIONS C12). */
export const BOOKING_STATUSES = ["confirmed", "declined", "cancelled"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_TYPES = ["deposit", "refund"] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export const NOTIFICATION_CHANNELS = ["email", "sms"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
