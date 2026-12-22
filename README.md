# temporal-banking-lab

A small banking date layer built on the **Temporal** API, sitting next to
the `Date` implementations it replaces — each legacy function is a real
bug class, pinned down by a test.

Companion code for the article *"Date Was Broken for 30 Years. Temporal
Just Fixed It in Every Browser — I Rebuilt a Banking Date Layer to Prove
It"*.

## What's inside

- `src/banking-dates.ts` — due-date schedules with anchor-day clamping
  (Jan 31 → Feb 28 → Mar 31), business-day arithmetic with holidays,
  calendar-day lateness, settlement dates with a 22:00
  `America/Sao_Paulo` cutoff, and explicit DST gap/fold resolution.
- `src/legacy.ts` — the same jobs with `Date`: month overflow skipping
  February, a due date rendering as last year in São Paulo, mutation,
  and millisecond math losing a day across spring-forward.
- `tests/banking-dates.test.ts` — 14 tests (`node:test`, no framework).

## Run it

Zero dependencies. You need a runtime with Temporal:

- **Browsers:** Chrome/Edge 144+, Firefox 139+, Safari 27.3+ (Temporal
  reached Baseline on 2026-12-14).
- **Node 26+:** Temporal is on by default — drop the flag below.
- **Node 24:** works behind `--harmony-temporal` (what the scripts use).
- **Older runtimes:** use a polyfill such as `@js-temporal/polyfill`
  and assign it to `globalThis.Temporal` before importing.

```bash
npm test   # 14 tests
npm run demo
```

## The one idea

A due date is not an instant. `Temporal.PlainDate` says exactly that;
`Date` cannot. Most date bugs in banking code are type errors that the
old API had no way to express.
