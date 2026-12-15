// Formatting (SPEC 10.1). Pure. Times are always shown in Eastern.
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { addDaysET, daysBetween, isAfterHours, toDateET, todayET, TZ, type DateET } from "./time";

/** $156,000 */
export function moneyExact(amount: number): string {
  return "$" + Math.trunc(amount).toLocaleString("en-US");
}

/** Millions cut (never rounded up) to one decimal, dropping ".0". Integer math only. */
function millionsCut(n: number): string {
  const tenths = Math.floor(n / 100_000);
  const whole = Math.floor(tenths / 10);
  const decimal = tenths % 10;
  return decimal === 0 ? String(whole) : `${whole}.${decimal}`;
}

/** $156k, $4.5M. Cuts, never rounds up: 999,999 -> $999k, 1,999,999 -> $1.9M. */
export function moneyShort(amount: number): string {
  const n = Math.max(0, Math.trunc(amount));
  if (n >= 1_000_000) return "$" + millionsCut(n) + "M";
  if (n >= 1_000) return "$" + Math.floor(n / 1_000) + "k";
  return "$" + n;
}

/** Whole percent, rounded down. 0 when there's nothing to divide by. */
export function percentDown(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.floor((part * 100) / whole);
}

/** "28 of 30 (93%)" */
export function countOf(part: number, whole: number): string {
  return `${part} of ${whole} (${percentDown(part, whole)}%)`;
}

function clock(ts: Date): string {
  return format(new TZDate(ts, TZ), "h:mm a");
}

/** "Today, 10:15 AM", "Yesterday, 4:40 PM", "Dec 11, 7:40 PM". */
export function formatEventTime(ts: Date, now: Date): string {
  const day = toDateET(ts);
  const today = todayET(now);
  if (day === today) return `Today, ${clock(ts)}`;
  if (day === addDaysET(today, -1)) return `Yesterday, ${clock(ts)}`;
  return format(new TZDate(ts, TZ), "MMM d, h:mm a");
}

/** Event time plus the after-hours label when it applies. */
export function formatEventTimeWithHours(ts: Date, now: Date): string {
  const text = formatEventTime(ts, now);
  return isAfterHours(ts) ? `${text} · after hours` : text;
}

/** "Mon, Dec 14" for an Eastern date. */
export function formatDate(dateET: DateET): string {
  const [y, m, d] = dateET.split("-").map(Number);
  return format(new Date(Date.UTC(y, m - 1, d, 12)), "EEE, MMM d");
}

/** "Monday, Dec 14" */
export function formatLongDate(dateET: DateET): string {
  const [y, m, d] = dateET.split("-").map(Number);
  return format(new Date(Date.UTC(y, m - 1, d, 12)), "EEEE, MMM d");
}

/** "Dec 12" */
export function formatShortDate(dateET: DateET): string {
  const [y, m, d] = dateET.split("-").map(Number);
  return format(new Date(Date.UTC(y, m - 1, d, 12)), "MMM d");
}

/** "10:15 AM" in Eastern. */
export function formatClock(ts: Date): string {
  return clock(ts);
}

/** "Tue Dec 16, 5:10 PM" for the demo banner. */
export function formatDemoTime(now: Date): string {
  return format(new TZDate(now, TZ), "EEE MMM d, h:mm a");
}

/** "due today", "tomorrow", "in 2 days", "1 day overdue", "3 days overdue". */
export function dueText(due: DateET, today: DateET): string {
  const days = daysBetween(today, due);
  if (days === 0) return "due today";
  if (days === 1) return "tomorrow";
  if (days > 1) return `in ${days} days`;
  return `${-days} ${-days === 1 ? "day" : "days"} overdue`;
}

/** "in 5 days", "today", "tomorrow", "2 days ago". */
export function daysLeftText(dateET: DateET, today: DateET): string {
  const days = daysBetween(today, dateET);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days > 1) return `in ${days} days`;
  return `${-days} ${-days === 1 ? "day" : "days"} ago`;
}

/** "1 day", "4 days" */
export function plural(n: number, word: string): string {
  return `${n} ${n === 1 ? word : word + "s"}`;
}
