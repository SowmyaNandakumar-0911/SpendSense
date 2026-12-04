// The only module that touches localStorage.
import {
  CATEGORIES,
  CURRENCIES,
  MAX_AMOUNT,
  STORAGE_KEYS,
  defaultSettings,
} from "./constants.js";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function readJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null; // corrupt JSON or storage unavailable
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false; // quota exceeded or storage unavailable
  }
}

function toAmount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= MAX_AMOUNT ? n : 0;
}

export function getSettings() {
  const defaults = defaultSettings();
  const stored = readJSON(STORAGE_KEYS.settings);
  if (!stored || typeof stored !== "object") return defaults;

  const budgets = {};
  for (const category of CATEGORIES) {
    budgets[category] = toAmount(stored.budgets && stored.budgets[category]);
  }
  return {
    currency: CURRENCIES[stored.currency] ? stored.currency : defaults.currency,
    income: toAmount(stored.income),
    budgets,
  };
}

export function saveSettings(settings) {
  return writeJSON(STORAGE_KEYS.settings, settings);
}

function sanitizeExpense(item) {
  if (!item || typeof item !== "object") return null;
  const amount = Number(item.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
  if (typeof item.date !== "string" || !DATE_RE.test(item.date)) return null;
  return {
    id: typeof item.id === "string" && item.id ? item.id : newId(),
    date: item.date,
    description: String(item.description || "").slice(0, 200),
    amount,
    category: CATEGORIES.includes(item.category) ? item.category : "Others",
  };
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function getExpenses() {
  const stored = readJSON(STORAGE_KEYS.expenses);
  if (!Array.isArray(stored)) return [];
  return stored.map(sanitizeExpense).filter(Boolean);
}

export function saveExpenses(expenses) {
  return writeJSON(STORAGE_KEYS.expenses, expenses);
}

/** Validates, stores and returns the new expense (or null if invalid / not saved). */
export function addExpense(input) {
  const expense = sanitizeExpense({ ...input, id: newId() });
  if (!expense) return null;
  const expenses = getExpenses();
  expenses.push(expense);
  return saveExpenses(expenses) ? expense : null;
}

export function deleteExpense(id) {
  const expenses = getExpenses().filter((e) => e.id !== id);
  return saveExpenses(expenses);
}

export function replaceExpenses(expenses) {
  return saveExpenses(expenses.map(sanitizeExpense).filter(Boolean));
}
