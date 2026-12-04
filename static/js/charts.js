// Chart.js visualizations (Chart is loaded globally from the CDN script tag).
import { CATEGORIES, CATEGORY_COLORS, SAVINGS_CATEGORY } from "./constants.js";
import { formatMoney } from "./calc.js";

let donut = null;
let bar = null;

function chartAvailable() {
  return typeof window.Chart === "function";
}

function setFallback(visible) {
  document.getElementById("charts-fallback").hidden = !visible;
  document.getElementById("charts-grid").hidden = visible;
}

function donutData(summary) {
  // Donut shows where spending went (Savings is not spending, so it is excluded).
  const rows = summary.rows.filter((r) => !r.isSavings && r.amount > 0);
  return {
    labels: rows.map((r) => r.category),
    values: rows.map((r) => r.amount),
    colors: rows.map((r) => CATEGORY_COLORS[r.category]),
  };
}

export function renderCharts(summary, currency) {
  if (!chartAvailable()) {
    setFallback(true);
    return;
  }
  setFallback(false);

  // Match the app's typography and muted palette.
  window.Chart.defaults.font.family = '"Inter", system-ui, sans-serif';
  window.Chart.defaults.color = "#7a7891";

  const money = (n) => formatMoney(n, currency);
  const d = donutData(summary);
  const hasSpending = d.values.length > 0;
  document.getElementById("donut-empty").hidden = hasSpending;
  document.getElementById("donut-canvas").hidden = !hasSpending;

  // ---- Donut: spending by category ----
  if (donut) {
    donut.data.labels = d.labels;
    donut.data.datasets[0].data = d.values;
    donut.data.datasets[0].backgroundColor = d.colors;
    donut.options.plugins.tooltip.callbacks.label = (ctx) => ` ${ctx.label}: ${money(ctx.parsed)}`;
    donut.update();
  } else {
    donut = new window.Chart(document.getElementById("donut-canvas"), {
      type: "doughnut",
      data: {
        labels: d.labels,
        datasets: [{ data: d.values, backgroundColor: d.colors, borderWidth: 2 }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "60%",
        plugins: {
          legend: { position: "bottom" },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.label}: ${money(ctx.parsed)}` } },
        },
      },
    });
  }

  // ---- Bar: spent vs budget (Savings shown as saved vs goal) ----
  const labels = CATEGORIES.slice();
  const amounts = summary.rows.map((r) => r.amount);
  const budgets = summary.rows.map((r) => r.budget);
  const barColors = summary.rows.map((r) =>
    r.status === "over" ? "#dc2626" : CATEGORY_COLORS[r.category]
  );

  if (bar) {
    bar.data.labels = labels;
    bar.data.datasets[0].data = amounts;
    bar.data.datasets[0].backgroundColor = barColors;
    bar.data.datasets[1].data = budgets;
    bar.options.scales.y.ticks.callback = (v) => money(v);
    bar.options.plugins.tooltip.callbacks.label = (ctx) => ` ${ctx.dataset.label}: ${money(ctx.parsed.y)}`;
    bar.update();
  } else {
    bar = new window.Chart(document.getElementById("bar-canvas"), {
      type: "bar",
      data: {
        labels,
        datasets: [
          { label: "Actual", data: amounts, backgroundColor: barColors, borderRadius: 4 },
          {
            label: "Budget",
            data: budgets,
            backgroundColor: "rgba(139, 92, 246, 0.16)",
            borderColor: "#a78bfa",
            borderWidth: 1,
            borderRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { callback: (v) => money(v) } } },
        plugins: {
          legend: { position: "bottom", labels: { generateLabels: legendLabels } },
          tooltip: { callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(ctx.parsed.y)}` } },
        },
      },
    });
  }
}

// Legend for the "Actual" dataset uses a neutral color since bars are colored per category.
function legendLabels(chart) {
  return chart.data.datasets.map((ds, i) => ({
    text: ds.label === "Actual" ? `Actual (${SAVINGS_CATEGORY} = saved)` : ds.label,
    fillStyle: i === 0 ? "#7c3aed" : "rgba(139, 92, 246, 0.25)",
    strokeStyle: i === 0 ? "#7c3aed" : "#a78bfa",
    hidden: !chart.isDatasetVisible(i),
    datasetIndex: i,
  }));
}
