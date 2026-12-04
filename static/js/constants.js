// Shared constants. Keep CATEGORIES in sync with CATEGORIES in ai_service.py.

export const CATEGORIES = [
  "Rent",
  "Food",
  "Transport",
  "Bills",
  "Shopping",
  "Entertainment",
  "Health",
  "Savings",
  "Others",
];

// Savings is a goal, not a cost: it is tracked separately from "spent".
export const SAVINGS_CATEGORY = "Savings";

export const CATEGORY_COLORS = {
  Rent: "#6366f1",
  Food: "#f59e0b",
  Transport: "#06b6d4",
  Bills: "#ef4444",
  Shopping: "#ec4899",
  Entertainment: "#8b5cf6",
  Health: "#10b981",
  Savings: "#22c55e",
  Others: "#9ca3af",
};

export const CURRENCIES = {
  INR: { symbol: "₹", locale: "en-IN", label: "INR (₹)" },
  USD: { symbol: "$", locale: "en-US", label: "USD ($)" },
  EUR: { symbol: "€", locale: "en-IE", label: "EUR (€)" },
};

export const DEFAULT_CURRENCY = "INR";

// Budget status thresholds (fraction of budget used).
export const NEAR_THRESHOLD = 0.8;

export const STORAGE_KEYS = {
  settings: "spendsense.settings",
  expenses: "spendsense.expenses",
};

export const MAX_AMOUNT = 1e9;

export function defaultSettings() {
  const budgets = {};
  for (const category of CATEGORIES) budgets[category] = 0;
  return { currency: DEFAULT_CURRENCY, income: 0, budgets };
}
