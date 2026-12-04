// Income + category budget form.
import { CATEGORIES, CURRENCIES, MAX_AMOUNT } from "./constants.js";
import { formatMoney, sumBudgets } from "./calc.js";
import { getSettings, saveSettings } from "./storage.js";

const els = {};

function buildForm() {
  els.currency.innerHTML = "";
  for (const [code, info] of Object.entries(CURRENCIES)) {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = info.label;
    els.currency.appendChild(option);
  }

  els.grid.innerHTML = "";
  for (const category of CATEGORIES) {
    const label = document.createElement("label");
    label.textContent = category;
    const input = document.createElement("input");
    input.type = "number";
    input.min = "0";
    input.step = "0.01";
    input.inputMode = "decimal";
    input.placeholder = "0";
    input.id = `budget-${category}`;
    input.dataset.category = category;
    label.appendChild(input);
    els.grid.appendChild(label);
  }
}

function fillForm(settings) {
  els.income.value = settings.income || "";
  els.currency.value = settings.currency;
  for (const input of els.grid.querySelectorAll("input")) {
    const value = settings.budgets[input.dataset.category];
    input.value = value ? value : "";
  }
}

/** Empty -> 0. Returns NaN when the value is invalid. */
function parseField(input) {
  const raw = input.value.trim();
  if (raw === "") return 0;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 && n <= MAX_AMOUNT ? n : NaN;
}

function readForm() {
  const inputs = [els.income, ...els.grid.querySelectorAll("input")];
  inputs.forEach((i) => i.classList.remove("invalid"));

  const income = parseField(els.income);
  const budgets = {};
  let valid = !Number.isNaN(income);
  if (Number.isNaN(income)) els.income.classList.add("invalid");

  for (const input of els.grid.querySelectorAll("input")) {
    const value = parseField(input);
    if (Number.isNaN(value)) {
      input.classList.add("invalid");
      valid = false;
    }
    budgets[input.dataset.category] = value;
  }
  return { valid, settings: { currency: els.currency.value, income, budgets } };
}

function updateSummary() {
  const { settings } = readForm();
  const total = sumBudgets(settings.budgets);
  const cur = settings.currency;
  let text = `Total budgeted: ${formatMoney(total, cur)} of ${formatMoney(settings.income, cur)} income.`;
  if (settings.income > 0) {
    const diff = settings.income - total;
    text += diff >= 0
      ? ` ${formatMoney(diff, cur)} unallocated.`
      : ` Budgets exceed income by ${formatMoney(-diff, cur)}.`;
  }
  els.summary.textContent = text;
}

function showMessage(text, type) {
  els.message.textContent = text;
  els.message.className = `message ${type || ""}`;
}

/** Re-reads saved settings into the form (used after sample data sets a default budget). */
export function refreshSetup() {
  if (!els.form) return;
  fillForm(getSettings());
  updateSummary();
}

export function initSetup({ onChange }) {
  els.form = document.getElementById("setup-form");
  els.income = document.getElementById("income-input");
  els.currency = document.getElementById("currency-select");
  els.grid = document.getElementById("budget-grid");
  els.summary = document.getElementById("budget-summary");
  els.message = document.getElementById("setup-message");

  buildForm();
  fillForm(getSettings());
  updateSummary();

  els.form.addEventListener("input", () => {
    updateSummary();
    showMessage("");
  });
  els.currency.addEventListener("change", updateSummary);

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const { valid, settings } = readForm();
    if (!valid) {
      showMessage("Please enter valid, non-negative numbers.", "error");
      return;
    }
    if (!saveSettings(settings)) {
      showMessage("Could not save: browser storage is unavailable or full.", "error");
      return;
    }
    const over = sumBudgets(settings.budgets) > settings.income;
    showMessage(
      over ? "Saved. Note: budgets exceed your income." : "Saved.",
      over ? "warn" : "success"
    );
    onChange(settings);
  });
}
