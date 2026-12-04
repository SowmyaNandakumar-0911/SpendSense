// Dashboard: summary cards and category breakdown table.
import { buildWarnings, formatMoney, summarize } from "./calc.js";
import { clear, el } from "./dom.js";

const STATUS_BADGES = {
  none: { className: "none", label: "-" },
  unbudgeted: { className: "near", label: "No budget" },
  ok: { className: "ok", label: "On track" },
  near: { className: "near", label: "Near limit" },
  over: { className: "over", label: "Over budget" },
  saving: { className: "ok", label: "Saving" },
  "goal-met": { className: "ok", label: "Goal met" },
};

function statCard(label, value, sub, valueClass = "") {
  return el("div", { className: "stat" }, [
    el("div", { className: "stat-label", text: label }),
    el("div", { className: `stat-value ${valueClass}`.trim(), text: value }),
    el("div", { className: "stat-sub", text: sub }),
  ]);
}

function renderCards(container, summary, currency) {
  const money = (n) => formatMoney(n, currency);
  const spentSub =
    summary.pctOfIncomeSpent === null
      ? "Set your income to see %"
      : `${Math.round(summary.pctOfIncomeSpent)}% of income`;
  const remainingClass = summary.income > 0 ? (summary.remaining < 0 ? "negative" : "positive") : "";

  clear(container);
  container.append(
    statCard("Monthly income", money(summary.income), "Set in budgets"),
    statCard("Total spent", money(summary.spent), `${summary.count} transaction(s)`),
    statCard("Saved", money(summary.saved), "Moved to Savings"),
    statCard("Remaining balance", money(summary.remaining), "Income - spent - saved", remainingClass),
    statCard("Total budgeted", money(summary.totalBudget), "Across all categories")
  );
}

function renderAlerts(container, summary, currency) {
  clear(container);
  for (const warning of buildWarnings(summary, currency)) {
    container.appendChild(
      el("div", {
        className: `alert ${warning.level}`,
        text: `${warning.level === "over" ? "⚠ " : "• "}${warning.text}`,
        attrs: { role: "alert" },
      })
    );
  }
}

function progressBar(row) {
  const pct = row.pctOfBudget === null ? 0 : row.pctOfBudget;
  const level = row.isSavings ? "" : row.status === "over" ? "over" : row.status === "near" ? "near" : "";
  const bar = el("div", {
    className: `progress-bar ${level}`.trim(),
  });
  bar.style.width = `${Math.min(pct, 100)}%`;
  const track = el(
    "div",
    {
      className: "progress",
      attrs: {
        role: "progressbar",
        "aria-valuemin": "0",
        "aria-valuemax": "100",
        "aria-valuenow": String(Math.min(Math.round(pct), 100)),
        "aria-label": `${row.category} budget used`,
      },
    },
    [bar]
  );
  return track;
}

function renderTable(tbody, summary, currency) {
  const money = (n) => formatMoney(n, currency);
  clear(tbody);
  for (const row of summary.rows) {
    const badge = STATUS_BADGES[row.status];
    const pctBudget = row.pctOfBudget === null ? "-" : `${Math.round(row.pctOfBudget)}%`;
    const pctSpend = row.pctOfSpending === null ? "-" : `${row.pctOfSpending.toFixed(1)}%`;
    tbody.appendChild(
      el("tr", {}, [
        el("td", { text: row.category }),
        el("td", { className: "num", text: money(row.amount) }),
        el("td", { className: "num", text: row.budget > 0 ? money(row.budget) : "-" }),
        el("td", { className: "num", text: row.budget > 0 ? money(row.remaining) : "-" }),
        el("td", { className: "num", text: pctBudget }),
        el("td", {}, [row.budget > 0 ? progressBar(row) : el("span", { className: "hint", text: "-" })]),
        el("td", { className: "num", text: pctSpend }),
        el("td", {}, [el("span", { className: `badge ${badge.className}`, text: badge.label })]),
      ])
    );
  }
}

/** Renders the dashboard and returns the computed summary (reused by charts / AI). */
export function renderDashboard({ monthExpenses, settings, month }) {
  const summary = summarize(monthExpenses, settings);
  document.getElementById("dashboard-month").textContent = month;
  renderCards(document.getElementById("summary-cards"), summary, settings.currency);
  renderAlerts(document.getElementById("alerts"), summary, settings.currency);
  renderTable(document.getElementById("category-tbody"), summary, settings.currency);
  return summary;
}
