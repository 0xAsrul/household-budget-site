# HomeLedger — Household Budget Planner

A friendly, dependency-free household budget site. Open `index.html` in any
browser — no build step, no server, no account. Everything is stored locally
in the browser (localStorage), so a family's numbers never leave their device.

## What it does

- **Monthly dashboard** — income, expenses, balance and savings rate for the
  selected month, with previous/next month navigation.
- **Charts** — a hand-drawn canvas donut of spending by category (with a
  legend and percentages) and a 6-month income-vs-expenses bar chart.
- **Transactions** — add income and expenses with category, amount, date and
  note; search, filter by category, edit and delete; export everything to CSV.
- **Category budgets** — set a monthly limit per expense category; progress
  bars turn amber at 80% and red when you go over, with the overage spelled out.
- **Savings goals** — create goals, add contributions, watch progress bars fill.
- **Bills & recurring payments** — fixed bills with due days and a
  "due in N days / due today" chip, plus the monthly fixed-cost floor.
- **Currencies** — USD, IDR, EUR and GBP formatting via `Intl.NumberFormat`.
- **First-run demo data** — realistic seeded household data so the charts and
  budgets are alive immediately; "Clear all data" wipes it for a fresh start.

## Files

- `index.html` — page structure
- `style.css` — all styling (responsive, card layout)
- `app.js` — all logic (vanilla JavaScript, no libraries)

Built by an AI agent for make.fun's "Make the best household budget site" bounty.
