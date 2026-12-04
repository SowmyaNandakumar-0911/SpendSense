// Pure calculation / formatting helpers (no DOM, no storage).
import {
  CATEGORIES,
  CURRENCIES,
  DEFAULT_CURRENCY,
  NEAR_THRESHOLD,
  SAVINGS_CATEGORY,
} from "./constants.js";

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function formatMoney(amount, currencyCode = DEFAULT_CURRENCY) {
  const currency = CURRENCIES[currencyCode] || CURRENCIES[DEFAULT_CURRENCY];
  const value = Number.isFinite(amount) ? amount : 0;
  const formatted = Math.abs(value).toLocaleString(currency.locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${value < 0 ? "-" : ""}${currency.symbol}${formatted}`;
}

export function sumBudgets(budgets) {
  return round2(
    CATEGORIES.reduce((sum, category) => sum + (Number(budgets[category]) || 0), 0)
  );
}

/** Expenses whose date falls in `month` ("YYYY-MM"). */
export function filterByMonth(expenses, month) {
  return expenses.filter((e) => e.date.startsWith(`${month}-`));
}

export function totalsByCategory(expenses) {
  const totals = {};
  for (const category of CATEGORIES) totals[category] = 0;
  for (const e of expenses) {
    const key = CATEGORIES.includes(e.category) ? e.category : "Others";
    totals[key] += e.amount;
  }
  for (const category of CATEGORIES) totals[category] = round2(totals[category]);
  return totals;
}

/**
 * Status for a category:
 *  - Normal categories: "none" (no budget, no spend), "unbudgeted" (spend without a budget),
 *    "ok", "near" (>= 80% used), "over" (> 100% used).
 *  - Savings is a goal, not a cost: "none", "saving" or "goal-met".
 */
export function budgetStatus(category, amount, budget) {
  if (category === SAVINGS_CATEGORY) {
    if (budget > 0 && amount >= budget) return "goal-met";
    return amount > 0 ? "saving" : "none";
  }
  if (budget <= 0) return amount > 0 ? "unbudgeted" : "none";
  const ratio = amount / budget;
  if (ratio > 1) return "over";
  if (ratio >= NEAR_THRESHOLD) return "near";
  return "ok";
}

/**
 * Builds the dashboard model for a set of (already month-filtered) expenses.
 * "spent" excludes Savings; money moved to Savings is tracked as "saved".
 * remaining = income - spent - saved.
 */
export function summarize(expenses, settings) {
  const totals = totalsByCategory(expenses);
  const saved = totals[SAVINGS_CATEGORY];
  const spent = round2(
    CATEGORIES.filter((c) => c !== SAVINGS_CATEGORY).reduce((s, c) => s + totals[c], 0)
  );

  const rows = CATEGORIES.map((category) => {
    const amount = totals[category];
    const budget = Number(settings.budgets[category]) || 0;
    const isSavings = category === SAVINGS_CATEGORY;
    return {
      category,
      amount,
      budget,
      isSavings,
      remaining: round2(budget - amount),
      pctOfBudget: budget > 0 ? round2((amount / budget) * 100) : null,
      pctOfSpending: !isSavings && spent > 0 ? round2((amount / spent) * 100) : null,
      status: budgetStatus(category, amount, budget),
    };
  });

  const income = Number(settings.income) || 0;
  return {
    income,
    spent,
    saved,
    remaining: round2(income - spent - saved),
    totalBudget: sumBudgets(settings.budgets),
    pctOfIncomeSpent: income > 0 ? round2((spent / income) * 100) : null,
    rows,
    count: expenses.length,
  };
}

/** Human-readable warnings, most severe first. */
export function buildWarnings(summary, currencyCode) {
  const money = (n) => formatMoney(n, currencyCode);
  const warnings = [];

  if (summary.income > 0 && summary.remaining < 0) {
    warnings.push({
      level: "over",
      text: `You have committed ${money(-summary.remaining)} more than your monthly income.`,
    });
  }
  for (const row of summary.rows) {
    if (row.status === "over") {
      warnings.push({
        level: "over",
        text: `${row.category} is over budget by ${money(-row.remaining)} (${Math.round(row.pctOfBudget)}% used).`,
      });
    } else if (row.status === "near") {
      warnings.push({
        level: "near",
        text: `${row.category} has used ${Math.round(row.pctOfBudget)}% of its budget (${money(row.remaining)} left).`,
      });
    } else if (row.status === "unbudgeted") {
      warnings.push({
        level: "near",
        text: `${row.category} has ${money(row.amount)} spent but no budget set.`,
      });
    }
  }
  return warnings.sort((a, b) => (a.level === b.level ? 0 : a.level === "over" ? -1 : 1));
}
