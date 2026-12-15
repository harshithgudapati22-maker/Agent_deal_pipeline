// Time rules (SPEC Section 5). Pure: every function takes its times as inputs.
// A "DateET" is a plain Eastern calendar date string: 'YYYY-MM-DD'.
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const TZ = "America/New_York";
export type DateET = string;

const DAY_MS = 24 * 60 * 60 * 1000;
export const WORKDAY_START_HOUR = 9;
export const WORKDAY_END_HOUR = 17;

/** The Eastern calendar date of a moment. */
export function toDateET(ts: Date): DateET {
  return format(new TZDate(ts, TZ), "yyyy-MM-dd");
}

/** Today's Eastern date. */
export function todayET(now: Date): DateET {
  return toDateET(now);
}

function parts(dateET: DateET): [number, number, number] {
  const [y, m, d] = dateET.split("-").map(Number);
  return [y, m, d];
}

/** Calendar days from a to b (b - a). Weekends count. */
export function daysBetween(a: DateET, b: DateET): number {
  const [ay, am, ad] = parts(a);
  const [by, bm, bd] = parts(b);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / DAY_MS);
}

/** The Eastern date n calendar days after dateET (n may be negative). */
export function addDaysET(dateET: DateET, n: number): DateET {
  const [y, m, d] = parts(dateET);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The moment that is hh:mm Eastern on the given Eastern date. */
export function atTimeET(dateET: DateET, hour: number, minute = 0): Date {
  const [y, m, d] = parts(dateET);
  return new Date(new TZDate(y, m - 1, d, hour, minute, 0, TZ).getTime());
}

/** Midnight Eastern at the start of the given date. */
export function startOfDayET(dateET: DateET): Date {
  return atTimeET(dateET, 0, 0);
}

/** 5:00 PM Eastern on the given date: the end-of-day deadline. */
export function workdayEnd(dateET: DateET): Date {
  return atTimeET(dateET, WORKDAY_END_HOUR, 0);
}

/** Minutes since Eastern midnight for a moment. */
function minuteOfDayET(ts: Date): number {
  const local = new TZDate(ts, TZ);
  return local.getHours() * 60 + local.getMinutes();
}

/** Before 9:00 AM or at/after 5:00 PM Eastern. */
export function isAfterHours(ts: Date): boolean {
  const minute = minuteOfDayET(ts);
  return minute < WORKDAY_START_HOUR * 60 || minute >= WORKDAY_END_HOUR * 60;
}

/** Monday to Friday. */
export function isWorkday(dateET: DateET): boolean {
  const [y, m, d] = parts(dateET);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return weekday !== 0 && weekday !== 6;
}

// ---- Demo clock (SPEC 5.4) ----

/** getNow() = real time + offset. */
export function applyOffset(realNow: Date, offsetMinutes: number): Date {
  return new Date(realNow.getTime() + offsetMinutes * 60_000);
}

/** The clock only moves forward: negative steps are ignored. */
export function advanceOffset(currentOffset: number, addMinutes: number): number {
  if (!Number.isFinite(addMinutes) || addMinutes <= 0) return currentOffset;
  return currentOffset + Math.floor(addMinutes);
}

/** New offset that puts the clock at 5:00 PM Eastern today. Does nothing if already past it. */
export function offsetForJumpTo5pm(realNow: Date, currentOffset: number): number {
  const now = applyOffset(realNow, currentOffset);
  const target = workdayEnd(todayET(now));
  if (now.getTime() >= target.getTime()) return currentOffset;
  const extraMinutes = Math.ceil((target.getTime() - now.getTime()) / 60_000);
  return currentOffset + extraMinutes;
}
