// Entry point: wires the modules together.
import { filterByMonth } from "./calc.js";
import { initAI, resetInsights } from "./ai.js";
import { renderCharts } from "./charts.js";
import { renderDashboard } from "./dashboard.js";
import { initExpenses, renderExpenseList, syncMonth } from "./expenses.js";
import { initExtras, renderProjection } from "./extras.js";
import { initSetup } from "./setup.js";
import { getExpenses, getSettings } from "./storage.js";

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const state = { month: currentMonth() };
let monthPicker;

function insightPayload() {
  const settings = getSettings();
  return {
    month: state.month,
    currency: settings.currency,
    income: settings.income,
    budgets: settings.budgets,
    expenses: filterByMonth(getExpenses(), state.month).map(({ date, description, category, amount }) => ({
      date,
      description,
      category,
      amount,
    })),
  };
}

function render() {
  resetInsights();
  const settings = getSettings();
  const monthExpenses = filterByMonth(getExpenses(), state.month);
  const summary = renderDashboard({ monthExpenses, settings, month: state.month });
  renderProjection(summary, state.month, settings.currency);
  renderCharts(summary, settings.currency);
  renderExpenseList();
}

/** Called after any data change. `month` optionally switches the viewed month. */
function handleChange({ month } = {}) {
  if (month && month !== state.month) {
    state.month = month;
    monthPicker.value = month;
    syncMonth();
  }
  render();
}

function init() {
  monthPicker = document.getElementById("month-picker");
  monthPicker.value = state.month;
  monthPicker.addEventListener("change", () => {
    state.month = monthPicker.value || currentMonth();
    monthPicker.value = state.month;
    syncMonth();
    render();
  });

  initSetup({ onChange: () => handleChange() });
  initExpenses({ onChange: handleChange, getMonth: () => state.month });
  initAI({ getInsightPayload: insightPayload });
  initExtras({ getMonth: () => state.month, onChange: handleChange });
  render();
}

init();
