// Optional features: sample data, CSV export, month-end projection.
import { filterByMonth, formatMoney } from "./calc.js";
import { clear, el } from "./dom.js";
import { getExpenses, getSettings, replaceExpenses, saveSettings } from "./storage.js";
import { refreshSetup } from "./setup.js";

// --------------------------------------------------------------------------- //
// Pure helpers (unit-tested)
// --------------------------------------------------------------------------- //

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function daysInMonth(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(y, m, 0).getDate();
}

/**
 * Projects month-end spending (excluding Savings) from the pace so far.
 * Returns null for months other than the current one, or when there is no spending yet.
 */
export function projectMonthEnd(summary, month, today = new Date()) {
  if (month !== monthKey(today) || summary.spent <= 0) return null;
  const total = daysInMonth(month);
  const elapsed = Math.min(today.getDate(), total);
  const projected = Math.round((summary.spent / elapsed) * total * 100) / 100;
  return { projected, elapsed, total, dailyAverage: Math.round((summary.spent / elapsed) * 100) / 100 };
}

/** Neutralise spreadsheet formula injection and quote fields for CSV. */
export function csvField(value) {
  let text = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCSV(expenses) {
  const rows = [["Date", "Description", "Category", "Amount"]];
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([e.date, e.description, e.category, e.amount]);
  }
  return rows.map((row) => row.map(csvField).join(",")).join("\r\n") + "\r\n";
}

/** Sample transactions as [dayOfMonth, description, category, amount]. */
export const SAMPLE_EXPENSES = [
  [1, "Monthly rent", "Rent", 15000],
  [2, "Groceries - BigBasket", "Food", 2400],
  [3, "Metro card recharge", "Transport", 500],
  [4, "Electricity bill", "Bills", 1800],
  [5, "Swiggy dinner", "Food", 650],
  [6, "Netflix subscription", "Entertainment", 649],
  [8, "Uber to airport", "Transport", 780],
  [9, "Pharmacy - medicines", "Health", 420],
  [10, "New running shoes", "Shopping", 3200],
  [12, "SIP investment", "Savings", 5000],
  [14, "Internet bill", "Bills", 999],
  [16, "Movie tickets", "Entertainment", 700],
  [18, "Restaurant lunch", "Food", 1100],
  [20, "Amazon order", "Shopping", 2100],
  [22, "Petrol", "Transport", 1200],
  [25, "Gym membership", "Health", 1500],
];

const SAMPLE_INCOME = 60000;
const SAMPLE_BUDGETS = {
  Rent: 15000,
  Food: 6000,
  Transport: 3000,
  Bills: 3500,
  Shopping: 4000,
  Entertainment: 1500,
  Health: 2500,
  Savings: 8000,
  Others: 1000,
};

export function buildSampleExpenses(month, today = new Date()) {
  const lastDay = monthKey(today) === month ? today.getDate() : daysInMonth(month);
  return SAMPLE_EXPENSES.map(([day, description, category, amount], i) => ({
    id: `sample-${month}-${i}`,
    date: `${month}-${String(Math.min(day, lastDay)).padStart(2, "0")}`,
    description,
    category,
    amount,
  }));
}

// --------------------------------------------------------------------------- //
// UI
// --------------------------------------------------------------------------- //

function message(text, type) {
  const node = document.getElementById("extras-message");
  node.textContent = text;
  node.className = `message ${type || ""}`;
}

export function renderProjection(summary, month, currency) {
  const box = document.getElementById("projection");
  clear(box);
  const result = projectMonthEnd(summary, month);
  if (!result) {
    box.appendChild(
      el("p", {
        className: "hint",
        text: "Month-end projection appears for the current month once you have logged some spending.",
      })
    );
    return;
  }
  const money = (n) => formatMoney(n, currency);
  const lines = [
    `At your current pace (${money(result.dailyAverage)}/day over ${result.elapsed} of ${result.total} days), you are on track to spend about ${money(result.projected)} by month end.`,
  ];
  let level = "near";
  const savingsRow = summary.rows.find((r) => r.isSavings);
  const spendingBudget = summary.totalBudget - (savingsRow ? savingsRow.budget : 0);
  if (spendingBudget > 0) {
    const diff = spendingBudget - result.projected;
    lines.push(
      diff >= 0
        ? `That is ${money(diff)} under your spending budget of ${money(spendingBudget)}.`
        : `That is ${money(-diff)} over your spending budget of ${money(spendingBudget)}.`
    );
    if (diff < 0) level = "over";
  }
  if (summary.income > 0 && result.projected + summary.saved > summary.income) {
    lines.push("Projected spending plus savings would exceed your income.");
    level = "over";
  }
  box.appendChild(el("div", { className: `alert ${level}`, text: lines.join(" ") }));
}

function loadSample(month, onChange) {
  const existing = filterByMonth(getExpenses(), month);
  const note = existing.length ? ` Your ${existing.length} existing expense(s) will be kept.` : "";
  if (!window.confirm(`Add ${SAMPLE_EXPENSES.length} sample expenses to ${month}?${note}`)) return;

  // Replace a previously loaded sample for this month instead of duplicating it.
  const kept = getExpenses().filter((e) => !e.id.startsWith(`sample-${month}-`));
  const saved = replaceExpenses([...kept, ...buildSampleExpenses(month)]);
  if (!saved) {
    message("Could not save sample data: browser storage is unavailable or full.", "error");
    return;
  }

  // Only fill in income/budgets when the user has not configured any.
  const settings = getSettings();
  const hasSetup = settings.income > 0 || Object.values(settings.budgets).some((v) => v > 0);
  if (!hasSetup) {
    saveSettings({ ...settings, income: SAMPLE_INCOME, budgets: { ...SAMPLE_BUDGETS } });
    refreshSetup();
  }
  message("Sample data loaded.", "success");
  onChange({});
}

function exportCSV(month) {
  const expenses = filterByMonth(getExpenses(), month);
  if (!expenses.length) {
    message("Nothing to export for this month.", "error");
    return;
  }
  const blob = new Blob(["\ufeff" + toCSV(expenses)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `spendsense-${month}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  message(`Exported ${expenses.length} expense(s).`, "success");
}

export function initExtras({ getMonth, onChange }) {
  document.getElementById("sample-btn").addEventListener("click", () => loadSample(getMonth(), onChange));
  document.getElementById("csv-btn").addEventListener("click", () => exportCSV(getMonth()));
}

