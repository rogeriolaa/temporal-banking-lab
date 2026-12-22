// The same jobs, done the way `Date` forces you to do them.
// Each function here is a bug I have seen in production-shaped code.
// They exist so the tests can pin the failure down, not as a strawman:
// every one of these is the "obvious" implementation.

/** Jan 31 + 1 month. Date rolls the overflow into March: Feb's bill
 *  lands on Mar 3, and the customer is billed twice in March. */
export function legacyAddOneMonth(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}

/** "2026-01-01" parsed by Date is midnight UTC. In São Paulo that
 *  instant is still Dec 31, 21:00 — last year. A due date stored as
 *  a Date and rendered locally can move to the previous day. */
export function legacyRenderInSaoPaulo(isoDate: string): string {
  return new Date(isoDate).toLocaleString("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

/** Date is mutable: "add a day" edits the object everyone else holds. */
export function legacyAddDayInPlace(d: Date): Date {
  d.setDate(d.getDate() + 1);
  return d;
}

/** Millisecond math across a DST transition: Mar 7 -> Mar 9 in
 *  New York is 47 hours, not 48. Dividing by 86_400_000 and flooring
 *  reports 1 day late for a payment made 2 calendar days later. */
export function legacyDaysBetween(aIso: string, bIso: string): number {
  const a = new Date(aIso).getTime();
  const b = new Date(bIso).getTime();
  return Math.floor((b - a) / 86_400_000);
}
