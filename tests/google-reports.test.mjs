import test from "node:test";
import assert from "node:assert/strict";
import { percentChange, reportPeriods } from "../src/lib/google-reports.mjs";

test("raporty Google porównują równe okresy i pomijają opóźnione dane GSC", () => {
  assert.deepEqual(reportPeriods(new Date("2026-12-10T00:00:00Z")), {
    analytics: {
      current: { startDate: "2026-11-13", endDate: "2026-12-10" },
      previous: { startDate: "2026-10-16", endDate: "2026-11-12" },
    },
    searchConsole: {
      current: { startDate: "2026-11-10", endDate: "2026-12-07" },
      previous: { startDate: "2026-10-13", endDate: "2026-11-09" },
    },
  });
});

test("zmiana procentowa obsługuje wzrost, spadek i brak okresu bazowego", () => {
  assert.equal(percentChange(120, 100), 20);
  assert.equal(percentChange(50, 100), -50);
  assert.equal(percentChange(0, 0), 0);
  assert.equal(percentChange(5, 0), null);
  assert.equal(percentChange("brak", 100), null);
});
