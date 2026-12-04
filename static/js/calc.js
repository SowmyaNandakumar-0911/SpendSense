// Pure calculation / formatting helpers (no DOM, no storage).
import { CATEGORIES, CURRENCIES, DEFAULT_CURRENCY } from "./constants.js";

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
  return CATEGORIES.reduce((sum, category) => sum + (Number(budgets[category]) || 0), 0);
}
