// A banking date layer built on Temporal.
//
// The core idea: a due date is not an instant. "Your bill is due on
// January 31" has no time zone, no hour, and no UTC offset. The legacy
// `Date` object cannot say that — every Date is an instant — so banking
// code ends up smuggling calendar dates through timestamps and hoping
// the time zone math cancels out. Temporal gives each concept its own
// type:
//
//   Temporal.PlainDate      a calendar date (due dates, holidays)
//   Temporal.PlainDateTime  a wall-clock date + time (no zone yet)
//   Temporal.ZonedDateTime  a wall-clock time in a real place (cutoffs)
//   Temporal.Instant        a point on the global timeline (audit logs)
//
// Zero dependencies. Requires a runtime with Temporal: every major
// browser since Safari 27.3 (Dec 2026), Node 26+, or Node 24 with
// --harmony-temporal. Older runtimes need a polyfill — see README.

declare const Temporal: any;

export type PlainDate = any; // Temporal.PlainDate
export type ZonedDateTime = any; // Temporal.ZonedDateTime

const BANK_TIME_ZONE = "America/Sao_Paulo";
const CUTOFF_HOUR = 22; // payments after 22:00 local settle next business day

function plainDate(iso: string): PlainDate {
  return Temporal.PlainDate.from(iso);
}

/**
 * The due date `monthsAhead` months after an anchor day-of-month.
 *
 * The anchor is the day the customer chose (say, the 31st). Short months
 * clamp to their last day, but the anchor is never lost: Jan 31 ->
 * Feb 28 -> Mar 31. With `Date`, Jan 31 + 1 month rolls over to Mar 3
 * and February's bill simply never exists (see legacy.ts).
 */
export function dueDate(anchorDay: number, year: number, month: number): PlainDate {
  const first = Temporal.PlainDate.from({ year, month, day: 1 });
  const day = Math.min(anchorDay, first.daysInMonth);
  return Temporal.PlainDate.from({ year, month, day });
}

/** The next `count` due dates starting from a first due date. */
export function dueDateSchedule(firstDue: string, count: number): string[] {
  const first = plainDate(firstDue);
  const anchorDay = first.day;
  const dates: string[] = [];
  for (let i = 0; i < count; i++) {
    const target = first.add({ months: i });
    dates.push(dueDate(anchorDay, target.year, target.month).toString());
  }
  return dates;
}

/** Monday=1 ... Sunday=7 in Temporal. Business days are Mon-Fri. */
export function isBusinessDay(date: PlainDate, holidays: ReadonlySet<string>): boolean {
  return date.dayOfWeek <= 5 && !holidays.has(date.toString());
}

/** Move forward `n` business days, skipping weekends and holidays. */
export function addBusinessDays(
  start: string,
  n: number,
  holidays: ReadonlySet<string> = new Set(),
): string {
  let date = plainDate(start);
  let remaining = n;
  while (remaining > 0) {
    date = date.add({ days: 1 });
    if (isBusinessDay(date, holidays)) remaining--;
  }
  return date.toString();
}

/** The first business day on or after `date` (a due date that lands on
 *  a Sunday is payable on Monday, in most retail banking rules). */
export function rollToBusinessDay(
  date: string,
  holidays: ReadonlySet<string> = new Set(),
): string {
  let current = plainDate(date);
  while (!isBusinessDay(current, holidays)) {
    current = current.add({ days: 1 });
  }
  return current.toString();
}

/**
 * Whole calendar days between a due date and the payment date.
 * PlainDate arithmetic counts calendar days — no 23/25-hour DST days,
 * no millisecond division, no Math.round() superstition.
 */
export function daysLate(due: string, paidOn: string): number {
  const days = plainDate(due).until(plainDate(paidOn), { largestUnit: "days" }).days;
  return Math.max(0, days);
}

/**
 * Which business day does a payment settle on?
 *
 * Input is an Instant (when the customer tapped "pay", stored in UTC).
 * The cutoff rule is wall-clock in the bank's time zone: after 22:00
 * local, or on a non-business day, settlement moves to the next
 * business day. This is the one place an instant and a calendar meet,
 * and Temporal makes the conversion explicit instead of accidental.
 */
export function settlementDate(
  submittedAtIso: string,
  holidays: ReadonlySet<string> = new Set(),
  timeZone: string = BANK_TIME_ZONE,
): string {
  const local: ZonedDateTime = Temporal.Instant.from(submittedAtIso).toZonedDateTimeISO(timeZone);
  let date: PlainDate = local.toPlainDate();
  const afterCutoff = local.hour >= CUTOFF_HOUR;
  if (afterCutoff || !isBusinessDay(date, holidays)) {
    date = plainDate(addBusinessDays(date.toString(), 1, holidays));
    // addBusinessDays from a weekend lands on Monday; from Friday
    // after cutoff it also lands on Monday. Both are what we want,
    // but a Saturday submission should settle Monday, not Tuesday:
    if (!afterCutoff) date = plainDate(rollToBusinessDay(local.toPlainDate().toString(), holidays));
  }
  return date.toString();
}

/**
 * Resolve a wall-clock time that may not exist (spring-forward gap) or
 * may exist twice (fall-back fold). `Date` picks silently; Temporal
 * makes you say which one you mean — and defaults to a documented,
 * testable policy ("compatible": gap shifts forward, fold picks earlier).
 */
export function resolveWallClock(
  localIso: string,
  timeZone: string,
  disambiguation: "compatible" | "earlier" | "later" | "reject" = "compatible",
): string {
  return Temporal.PlainDateTime.from(localIso)
    .toZonedDateTime(timeZone, { disambiguation })
    .toString();
}
