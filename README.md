# SpendSense

AI-powered monthly expense tracker. Flask backend, vanilla HTML/CSS/JS frontend, Chart.js charts, and Claude (Anthropic SDK) for transaction categorization and spending insights.

Expenses, income and budgets are stored in your browser's `localStorage`. The Flask server holds no data; it only serves the app and proxies the two AI calls so your API key stays on the server.

## Setup

```powershell
cd spendsense
python -m venv venv
.\venv\Scripts\Activate.ps1          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env               # macOS/Linux: cp .env.example .env
```

Edit `.env`:

| Variable | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Your Anthropic API key (server-side only) |
| `CATEGORIZE_MODEL` | Fast model for categorizing transactions (default `claude-haiku-5-5`) |
| `INSIGHT_MODEL` | Stronger model for spending insights (default `claude-sonnet-5-5`) |
| `PORT`, `FLASK_DEBUG` | Optional. Defaults: `5000`, `0` |

Model IDs change over time; check Anthropic's [models overview](https://platform.claude.com/docs/en/models/overview) and update `.env` if needed. `.env` is git-ignored. Never commit it.

## Run

```powershell
python app.py
```

Open http://127.0.0.1:5000. Chart.js loads from a CDN, so charts need an internet connection. Without an API key everything works except the two AI features, and the app tells you so.

## Using it

1. **Income & budgets**: enter monthly income and a budget per category (Rent, Food, Transport, Bills, Shopping, Entertainment, Health, Savings, Others). Default currency is INR (₹); USD and EUR are also available.
2. **Add expenses**: date, description, amount, category. Click **AI** next to the category to let Claude suggest one. Delete rows from the list.
3. **Dashboard** (for the month picked in the header): income, total spent, saved, remaining balance, per-category spent / budget / % used with progress bars, and warnings at 80% of budget (near limit) and over 100% (over budget).
4. **Charts**: donut of spending by category and bar chart of actual vs budget.
5. **AI spending coach**: summary, insights and tips for the selected month.
6. **Extras**: *Load sample data*, *Export CSV* (selected month), and a month-end projection for the current month.

### How numbers are calculated

- **Savings is not spending.** Money added to the Savings category is shown as "Saved", is excluded from "Total spent" and the donut chart, and is deducted from the remaining balance: `remaining = income - spent - saved`. Its budget acts as a savings goal.
- Budgets and income are monthly and apply to every month; expenses belong to the month of their date.

## Project layout

```
app.py              Flask app: page + /api/health, /api/categorize, /api/insights
ai_service.py       Anthropic client, prompts, validation, response parsing
templates/index.html
static/css/styles.css
static/js/
  main.js           wires modules together and re-renders on change
  constants.js      categories, currencies, thresholds
  storage.js        the only module touching localStorage
  calc.js           pure calculations: totals, percentages, warnings
  setup.js          income + budget form
  expenses.js       expense form and list
  dashboard.js      summary cards, warnings, category table
  charts.js         Chart.js donut + bar
  ai.js             calls the backend AI endpoints
  extras.js         sample data, CSV export, projection
tests/              Python (unittest) and JavaScript (node:test) tests
```

## API

- `GET /api/health` returns `{status, ai_configured}`.
- `POST /api/categorize` takes `{description, amount?}` and returns `{category}`. It always returns one of the nine categories, falling back to `Others`.
- `POST /api/insights` takes `{month, currency, income, budgets, expenses[]}` and returns `{summary, insights[], tips[]}`.

Errors are JSON `{error: "..."}` with a suitable status (400 invalid input, 429 rate limit, 502/504 upstream problems, 503 AI not configured).

## Tests

```powershell
python -m unittest discover -s tests -p "test_*.py" -v   # backend (Claude is mocked)
node --test tests/                                        # frontend logic (Node 20+)
```

## Notes and limitations

- Data lives in one browser's localStorage: clearing site data deletes it, and it does not sync across devices. Use **Export CSV** for backups.
- Expense descriptions are sent to Anthropic when you use the AI features.
- Single-user, local app: there is no authentication, so do not expose it publicly.
