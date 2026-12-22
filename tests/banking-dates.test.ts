import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dueDateSchedule,
  addBusinessDays,
  rollToBusinessDay,
  daysLate,
  settlementDate,
  resolveWallClock,
} from "../src/banking-dates.ts";
import {
  legacyAddOneMonth,
  legacyRenderInSaoPaulo,
  legacyAddDayInPlace,
  legacyDaysBetween,
} from "../src/legacy.ts";

// --- The bugs Date gives you for free -------------------------------------

test("legacy: Jan 31 + 1 month skips February entirely", () => {
  assert.equal(legacyAddOneMonth("2026-01-31"), "2026-03-03");
});

test("legacy: a due date parsed by Date is last year in São Paulo", () => {
  assert.equal(legacyRenderInSaoPaulo("2026-01-01"), "2025-12-31");
});

test("legacy: adding a day mutates the caller's Date", () => {
  const due = new Date(Date.UTC(2026, 0, 31));
  legacyAddDayInPlace(due);
  assert.equal(due.getUTCDate(), 1); // the original object moved
  assert.equal(due.getUTCMonth(), 1);
});

test("legacy: millisecond math loses a day across spring-forward", () => {
  // Mar 7 12:00 EST -> Mar 9 12:00 EDT is 47 hours.
  assert.equal(
    legacyDaysBetween("2026-03-07T12:00:00-05:00", "2026-03-09T12:00:00-04:00"),
    1,
  );
});

// --- The same jobs with Temporal ------------------------------------------

test("due dates clamp in February and recover the anchor in March", () => {
  assert.deepEqual(dueDateSchedule("2026-01-31", 4), [
    "2026-01-31",
    "2026-02-28",
    "2026-03-31",
    "2026-04-30",
  ]);
});

test("leap year: Jan 31 anchor lands on Feb 29", () => {
  assert.deepEqual(dueDateSchedule("2028-01-31", 3), [
    "2028-01-31",
    "2028-02-29",
    "2028-03-31",
  ]);
});

test("business days skip weekends and holidays", () => {
  // 2026-12-24 is a Thursday; 25th is a holiday, 26-27 weekend.
  const holidays = new Set(["2026-12-25", "2027-01-01"]);
  assert.equal(addBusinessDays("2026-12-24", 1, holidays), "2026-12-28");
  assert.equal(addBusinessDays("2026-12-31", 1, holidays), "2027-01-04");
});

test("a due date on Sunday rolls to Monday", () => {
  assert.equal(rollToBusinessDay("2026-12-27"), "2026-12-28"); // Sun -> Mon
  assert.equal(rollToBusinessDay("2026-12-28"), "2026-12-28"); // Mon stays
});

test("days late counts calendar days, DST or not", () => {
  assert.equal(daysLate("2026-03-07", "2026-03-09"), 2);
  assert.equal(daysLate("2026-01-31", "2026-01-31"), 0);
  assert.equal(daysLate("2026-01-31", "2026-01-15"), 0); // paid early
});

test("settlement: before the 22:00 cutoff settles same business day", () => {
  // Monday 2026-12-21 21:59 in São Paulo = 2026-12-22T00:59Z
  assert.equal(settlementDate("2026-12-22T00:59:00Z"), "2026-12-21");
});

test("settlement: after the cutoff settles next business day", () => {
  // Monday 2026-12-21 22:30 in São Paulo = 2026-12-22T01:30Z
  assert.equal(settlementDate("2026-12-22T01:30:00Z"), "2026-12-22");
});

test("settlement: Friday night and Saturday both settle Monday", () => {
  // Friday 2026-12-18 23:00 São Paulo = 2026-12-19T02:00Z
  assert.equal(settlementDate("2026-12-19T02:00:00Z"), "2026-12-21");
  // Saturday 2026-12-19 10:00 São Paulo = 2026-12-19T13:00Z
  assert.equal(settlementDate("2026-12-19T13:00:00Z"), "2026-12-21");
});

test("a wall-clock time inside the DST gap shifts forward, on purpose", () => {
  // 2026-03-08 02:30 never happens in New York.
  assert.equal(
    resolveWallClock("2026-03-08T02:30", "America/New_York"),
    "2026-03-08T03:30:00-04:00[America/New_York]",
  );
});

test("a wall-clock time inside the DST fold is your explicit choice", () => {
  // 2026-11-01 01:30 happens twice in New York.
  assert.equal(
    resolveWallClock("2026-11-01T01:30", "America/New_York", "earlier"),
    "2026-11-01T01:30:00-04:00[America/New_York]",
  );
  assert.equal(
    resolveWallClock("2026-11-01T01:30", "America/New_York", "later"),
    "2026-11-01T01:30:00-05:00[America/New_York]",
  );
  assert.throws(() =>
    resolveWallClock("2026-11-01T01:30", "America/New_York", "reject"),
  );
});
