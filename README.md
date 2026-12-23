# moneygoes

A minimalist, offline-first **Personal Expense Tracker** built with Next.js, TypeScript, Tailwind CSS, IndexedDB, Lucide icons, and Recharts, designed mobile-first for iPhone PWA use.

## Features

- **Fast Transaction Logging**: Floating `+` button opens a bottom sheet with auto-focused amount entry (`₹`), Expense/Income switcher, categories, payment methods (UPI, Cash, Debit Card, Credit Card, Bank Transfer, Other), automatic today date, and optional notes.
- **Home Dashboard**: Time-of-day greeting, Financial Overview (Total Income, Total Expenses, Available Balance, Savings), Monthly Spending budget progress, Spending Breakdown, and Recent Transactions.
- **Transaction History**: Chronological grouping by date with daily spending totals, search, filters (type, category, payment method, custom date range), inline edit, and confirmed delete.
- **Budgets**: Overall monthly limit with start month plus individual category budgets, gentle warnings at ≥80% and >100% without blocking entries.
- **Analytics & Insights**: Weekly spending bar chart, category breakdown donut, 6-month income vs. expenses comparison, average daily spending, and strictly data-calculated insights.
- **Recurring Transactions**: Daily, weekly, monthly, and yearly schedules with start and optional end dates, clearly separating scheduled items from completed transactions.
- **Privacy & Backups**: 100% local IndexedDB storage, offline PWA support, Light/Dark/System themes, JSON backup export/validated import, CSV history export, and confirmed data reset.

## Getting Started

```bash
npm install
npm run dev
```

### Production & Tests

```bash
npm run test
npm run typecheck
npm run build
npm run start
```
