import { dueDateSchedule, settlementDate, daysLate } from "./banking-dates.ts";
import { legacyAddOneMonth, legacyRenderInSaoPaulo, legacyDaysBetween } from "./legacy.ts";

console.log("Due-date schedule anchored on the 31st (Temporal):");
for (const d of dueDateSchedule("2026-01-31", 6)) console.log(" ", d);

console.log("\nThe same month-add with Date:");
console.log("  2026-01-31 + 1 month =", legacyAddOneMonth("2026-01-31"), "(February is gone)");

console.log("\nDue date 2026-01-01 rendered in São Paulo via Date:");
console.log(" ", legacyRenderInSaoPaulo("2026-01-01"), "(last year)");

console.log("\nDays late across US spring-forward (Mar 7 -> Mar 9):");
console.log("  Date millisecond math:", legacyDaysBetween("2026-03-07T12:00:00-05:00", "2026-03-09T12:00:00-04:00"));
console.log("  Temporal PlainDate:  ", daysLate("2026-03-07", "2026-03-09"));

console.log("\nSettlement with a 22:00 America/Sao_Paulo cutoff:");
console.log("  Mon 21:59 local ->", settlementDate("2026-12-22T00:59:00Z"));
console.log("  Mon 22:30 local ->", settlementDate("2026-12-22T01:30:00Z"));
console.log("  Fri 23:00 local ->", settlementDate("2026-12-19T02:00:00Z"));
console.log("  Sat 10:00 local ->", settlementDate("2026-12-19T13:00:00Z"));
