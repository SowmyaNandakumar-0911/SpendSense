// Manual expense entry form + expense list with deletion.
import { CATEGORIES, MAX_AMOUNT } from "./constants.js";
import { filterByMonth, formatMoney } from "./calc.js";
import { clear, el } from "./dom.js";
import { addExpense, deleteExpense, getExpenses, getSettings } from "./storage.js";

const els = {};
let onChange = () => {};
let getMonth = () => "";

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Default date for the form: today if viewing the current month, else the 1st of the viewed month. */
function defaultDate(month) {
  const today = todayISO();
  return month && !today.startsWith(month) ? `${month}-01` : today;
}

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function showMessage(text, type) {
  els.message.textContent = text;
  els.message.className = `message ${type || ""}`;
}

function handleSubmit(event) {
  event.preventDefault();
  [els.date, els.description, els.amount].forEach((i) => i.classList.remove("invalid"));

  const date = els.date.value;
  const description = els.description.value.trim();
  const amount = Number(els.amount.value);
  const category = els.category.value;

  const errors = [];
  if (!isRealDate(date)) {
    els.date.classList.add("invalid");
    errors.push("a valid date");
  }
  if (!description) {
    els.description.classList.add("invalid");
    errors.push("a description");
  }
  if (!els.amount.value || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) {
    els.amount.classList.add("invalid");
    errors.push("an amount greater than 0");
  }
  if (!CATEGORIES.includes(category)) errors.push("a category");
  if (errors.length) {
    showMessage(`Please enter ${errors.join(", ")}.`, "error");
    return;
  }

  const saved = addExpense({ date, description, amount, category });
  if (!saved) {
    showMessage("Could not save the expense: browser storage is unavailable or full.", "error");
    return;
  }
  els.description.value = "";
  els.amount.value = "";
  els.description.focus();
  showMessage("Expense added.", "success");
  onChange({ month: date.slice(0, 7) }); // jump to the month the expense belongs to
}

function handleDelete(expense) {
  const label = `${expense.description || expense.category} (${formatMoney(expense.amount, getSettings().currency)})`;
  if (!window.confirm(`Delete ${label}?`)) return;
  if (!deleteExpense(expense.id)) {
    showMessage("Could not delete the expense: browser storage error.", "error");
    return;
  }
  showMessage("Expense deleted.", "success");
  onChange({});
}

export function renderExpenseList() {
  const settings = getSettings();
  const month = getMonth();
  const list = filterByMonth(getExpenses(), month).sort(
    (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
  );

  clear(els.tbody);
  els.empty.hidden = list.length > 0;
  els.tableWrap.hidden = list.length === 0;

  for (const expense of list) {
    const deleteBtn = el("button", {
      className: "btn danger small",
      text: "Delete",
      attrs: { type: "button", "aria-label": `Delete ${expense.description}` },
    });
    deleteBtn.addEventListener("click", () => handleDelete(expense));

    els.tbody.appendChild(
      el("tr", {}, [
        el("td", { text: expense.date }),
        el("td", { className: "desc", text: expense.description }),
        el("td", { text: expense.category }),
        el("td", { className: "num", text: formatMoney(expense.amount, settings.currency) }),
        el("td", {}, [deleteBtn]),
      ])
    );
  }
}

/** Call when the selected month changes so the date field defaults sensibly. */
export function syncMonth() {
  els.date.value = defaultDate(getMonth());
}

export function getFormValues() {
  return { description: els.description.value.trim(), amount: Number(els.amount.value) };
}

export function setCategory(category) {
  if (CATEGORIES.includes(category)) els.category.value = category;
}

export function initExpenses(options) {
  onChange = options.onChange;
  getMonth = options.getMonth;

  els.form = document.getElementById("expense-form");
  els.date = document.getElementById("expense-date");
  els.description = document.getElementById("expense-description");
  els.amount = document.getElementById("expense-amount");
  els.category = document.getElementById("expense-category");
  els.message = document.getElementById("expense-message");
  els.tbody = document.getElementById("expense-tbody");
  els.empty = document.getElementById("expense-empty");
  els.tableWrap = document.getElementById("expense-table-wrap");

  for (const category of CATEGORIES) {
    els.category.appendChild(el("option", { text: category, attrs: { value: category } }));
  }
  els.category.value = "Others";
  syncMonth();
  els.form.addEventListener("submit", handleSubmit);
}
