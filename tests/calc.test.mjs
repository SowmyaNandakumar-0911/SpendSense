// Run with: node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  budgetStatus,
  buildWarnings,
  filterByMonth,
  formatMoney,
  summarize,
  totalsByCategory,
} from "../static/js/calc.js";
import { CATEGORIES, defaultSettings } from "../static/js/constants.js";

const settings = () => {
  const s = defaultSettings();
  s.income = 50000;
  s.budgets.Rent = 15000;
  s.budgets.Food = 5000;
  s.budgets.Savings = 10000;
  return s;
};

const exp = (date, category, amount) => ({ id: `${date}${category}${amount}`, date, description: "x", category, amount });

test("there are nine categories including Savings and Others", () => {
  assert.equal(CATEGORIES.length, 9);
  assert.ok(CATEGORIES.includes("Savings") && CATEGORIES.includes("Others"));
});

test("formatMoney defaults to INR with Indian digit grouping", () => {
  assert.equal(formatMoney(150000), "₹1,50,000");
  assert.equal(formatMoney(-250.5), "-₹250.5");
  assert.equal(formatMoney(100, "USD"), "$100");
});

test("filterByMonth keeps only matching months", () => {
  const list = [exp("2026-12-01", "Food", 1), exp("2026-11-30", "Food", 2)];
  assert.equal(filterByMonth(list, "2026-12").length, 1);
});

test("totalsByCategory sums and avoids float drift", () => {
  const t = totalsByCategory([exp("2026-12-01", "Food", 0.1), exp("2026-12-02", "Food", 0.2)]);
  assert.equal(t.Food, 0.3);
  assert.equal(t.Rent, 0);
});

test("summarize: savings are not counted as spent; remaining = income - spent - saved", () => {
  const s = summarize(
    [exp("2026-12-01", "Rent", 15000), exp("2026-12-02", "Food", 4500), exp("2026-12-03", "Savings", 5000)],
    settings()
  );
  assert.equal(s.spent, 19500);
  assert.equal(s.saved, 5000);
  assert.equal(s.remaining, 25500);
  const food = s.rows.find((r) => r.category === "Food");
  assert.equal(food.pctOfBudget, 90);
  assert.equal(food.status, "near");
  assert.equal(food.pctOfSpending, 23.08);
  assert.equal(s.rows.find((r) => r.category === "Savings").pctOfSpending, null);
});

test("budgetStatus thresholds", () => {
  assert.equal(budgetStatus("Food", 0, 0), "none");
  assert.equal(budgetStatus("Food", 10, 0), "unbudgeted");
  assert.equal(budgetStatus("Food", 79, 100), "ok");
  assert.equal(budgetStatus("Food", 80, 100), "near");
  assert.equal(budgetStatus("Food", 100, 100), "near");
  assert.equal(budgetStatus("Food", 101, 100), "over");
  assert.equal(budgetStatus("Savings", 100, 100), "goal-met");
  assert.equal(budgetStatus("Savings", 50, 100), "saving");
});

test("buildWarnings reports over-budget, near-limit and overspending vs income", () => {
  const s = summarize(
    [exp("2026-12-01", "Food", 6000), exp("2026-12-02", "Rent", 13000), exp("2026-12-03", "Shopping", 500)],
    settings()
  );
  const w = buildWarnings(s, "INR");
  assert.equal(w[0].level, "over");
  assert.ok(w.some((x) => x.text.includes("Food is over budget by ₹1,000")));
  assert.ok(w.some((x) => x.level === "near" && x.text.includes("Rent")));
  assert.ok(w.some((x) => x.text.includes("Shopping") && x.text.includes("no budget")));
});

test("no warnings when everything is within budget", () => {
  const s = summarize([exp("2026-12-01", "Food", 1000)], settings());
  assert.equal(buildWarnings(s, "INR").length, 0);
});
