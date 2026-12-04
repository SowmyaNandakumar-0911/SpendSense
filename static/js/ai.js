// Frontend client for the Flask AI endpoints. The API key never touches the browser.
import { clear, el } from "./dom.js";
import { getFormValues, setCategory } from "./expenses.js";

const REQUEST_TIMEOUT_MS = 60000;

async function postJSON(url, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    let data = null;
    try {
      data = await response.json();
    } catch {
      /* non-JSON error body */
    }
    if (!response.ok) {
      throw new Error((data && data.error) || `Request failed (status ${response.status}).`);
    }
    return data;
  } catch (error) {
    if (error.name === "AbortError") throw new Error("The request timed out. Please try again.");
    if (error instanceof TypeError) throw new Error("Could not reach the server. Is it running?");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function setMessage(node, text, type) {
  node.textContent = text;
  node.className = `message ${type || ""}`;
}

function renderList(container, title, items) {
  if (!items.length) return;
  container.appendChild(el("h3", { text: title }));
  container.appendChild(el("ul", {}, items.map((text) => el("li", { text }))));
}

function renderInsights(container, result) {
  clear(container);
  if (result.summary) container.appendChild(el("p", { className: "ai-summary", text: result.summary }));
  renderList(container, "Insights", result.insights);
  renderList(container, "Tips for next month", result.tips);
}

export function initAI({ getInsightPayload }) {
  const categorizeBtn = document.getElementById("ai-categorize-btn");
  const expenseMessage = document.getElementById("expense-message");
  const insightsBtn = document.getElementById("ai-insights-btn");
  const insightsMessage = document.getElementById("ai-insights-message");
  const insightsOutput = document.getElementById("ai-insights-output");
  const notice = document.getElementById("ai-notice");

  fetch("/api/health")
    .then((r) => r.json())
    .then((health) => {
      if (!health.ai_configured) {
        notice.hidden = false;
        notice.textContent =
          "AI features are off: add ANTHROPIC_API_KEY to your .env file and restart the server. Everything else works without it.";
      }
    })
    .catch(() => {});

  categorizeBtn.addEventListener("click", async () => {
    const { description, amount } = getFormValues();
    if (!description) {
      setMessage(expenseMessage, "Type a description first, then click Auto-categorize.", "error");
      return;
    }
    categorizeBtn.disabled = true;
    setMessage(expenseMessage, "Asking Claude to categorize...", "");
    try {
      const body = { description };
      if (Number.isFinite(amount) && amount > 0) body.amount = amount;
      const { category } = await postJSON("/api/categorize", body);
      setCategory(category);
      setMessage(expenseMessage, `Suggested category: ${category}. You can change it before adding.`, "success");
    } catch (error) {
      setMessage(expenseMessage, `AI categorization failed: ${error.message}`, "error");
    } finally {
      categorizeBtn.disabled = false;
    }
  });

  insightsBtn.addEventListener("click", async () => {
    const payload = getInsightPayload();
    if (!payload.expenses.length) {
      setMessage(insightsMessage, "Add at least one expense for this month first.", "error");
      return;
    }
    insightsBtn.disabled = true;
    clear(insightsOutput);
    insightsOutput.appendChild(el("p", { className: "loading", text: "Claude is analysing your spending..." }));
    setMessage(insightsMessage, "", "");
    try {
      renderInsights(insightsOutput, await postJSON("/api/insights", payload));
    } catch (error) {
      clear(insightsOutput);
      setMessage(insightsMessage, `Could not get insights: ${error.message}`, "error");
    } finally {
      insightsBtn.disabled = false;
    }
  });
}

/** Clears stale insights when the data/month changes. */
export function resetInsights() {
  clear(document.getElementById("ai-insights-output"));
  document.getElementById("ai-insights-message").textContent = "";
}
