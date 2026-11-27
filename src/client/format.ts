import { DateTime } from "luxon";

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatMoney = (cents: number) => money.format(cents / 100);

export const formatTime = (iso: string, zone: string) =>
  DateTime.fromISO(iso, { zone }).setLocale("en-US").toFormat("h:mm a");

export const formatDateTime = (iso: string, zone: string) =>
  DateTime.fromISO(iso, { zone }).setLocale("en-US").toFormat("cccc, LLLL d 'at' h:mm a");

/** For calendar dates (YYYY-MM-DD), which have no time zone. */
export const formatDate = (date: string) => DateTime.fromISO(date).setLocale("en-US").toFormat("cccc, LLLL d");

export const formatLength = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${minutes / 60} h`);
