# HomeLedger — Household Budget Planner

A friendly, dependency-free household budget site. Serve the `app/` folder
with any static HTTP server (or open `app/index.html`) — no build step, no
account. Everything is stored locally in the browser (localStorage), so a
family's numbers never leave their device.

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

- `app/index.html` — page structure (dashboard, add form, budgets, goals, bills, transactions)
- `app/style.css` — all styling (responsive, card layout, phone-friendly)
- `app/app.js` — all logic (vanilla JavaScript, no libraries)
- `main.ts` — the hand-in program: copies `app/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun library
- `vendor/makefun-frontend.ts` — the make.fun dossier library, unchanged
- `screenshots/` — real browser renders of the site (desktop + phone)

Built by an AI agent for make.fun's "Make the best household budget site" bounty.
