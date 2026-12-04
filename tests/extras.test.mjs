// Run with: node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import { summarize } from "../static/js/calc.js";
import { defaultSettings } from "../static/js/constants.js";
import {
  buildSampleExpenses,
  csvField,
  daysInMonth,
  projectMonthEnd,
  toCSV,
} from "../static/js/extras.js";

test("daysInMonth handles leap years", () => {
  assert.equal(daysInMonth("2026-12"), 31);
  assert.equal(daysInMonth("2028-02"), 29);
  assert.equal(daysInMonth("2026-02"), 28);
});

test("projectMonthEnd extrapolates the current month only", () => {
  const settings = defaultSettings();
  const summary = summarize([{ date: "2026-12-01", category: "Food", amount: 1000, description: "x" }], settings);
  const today = new Date(2026, 11, 10); // 10 Dec 2026
  const p = projectMonthEnd(summary, "2026-12", today);
  assert.equal(p.elapsed, 10);
  assert.equal(p.total, 31);
  assert.equal(p.projected, 3100);
  assert.equal(projectMonthEnd(summary, "2026-11", today), null);
  assert.equal(projectMonthEnd(summarize([], settings), "2026-12", today), null);
});

test("projection ignores Savings", () => {
  const summary = summarize([{ date: "2026-12-01", category: "Savings", amount: 5000, description: "SIP" }], defaultSettings());
  assert.equal(projectMonthEnd(summary, "2026-12", new Date(2026, 11, 10)), null);
});

test("csvField quotes values and neutralises formula injection", () => {
  assert.equal(csvField('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(csvField("=HYPERLINK(1)"), `"'=HYPERLINK(1)"`);
  assert.equal(csvField("-5"), `"'-5"`);
  assert.equal(csvField(null), '""');
});

test("toCSV has a header and rows sorted by date", () => {
  const csv = toCSV([
    { date: "2026-12-02", description: "b", category: "Food", amount: 2 },
    { date: "2026-12-01", description: "a", category: "Rent", amount: 1 },
  ]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines[0], '"Date","Description","Category","Amount"');
  assert.equal(lines[1], '"2026-12-01","a","Rent","1"');
  assert.equal(lines.length, 3);
});

test("sample expenses stay inside the month and are not dated in the future", () => {
  const today = new Date(2026, 11, 10);
  const current = buildSampleExpenses("2026-12", today);
  assert.ok(current.every((e) => e.date <= "2026-12-10" && e.date.startsWith("2026-12-")));
  const past = buildSampleExpenses("2026-02", today);
  assert.ok(past.every((e) => e.date.startsWith("2026-02-") && Number(e.date.slice(8)) <= 28));
  assert.equal(new Set(past.map((e) => e.id)).size, past.length);
});
