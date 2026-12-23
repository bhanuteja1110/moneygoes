"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronRight,
  PiggyBank,
  Plus,
  Settings,
  Wallet,
  WifiOff,
  X,
} from "lucide-react";
import type { AppTab, Transaction, TransactionType } from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { MonthSelector } from "@/components/ui/MonthSelector";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { CategoryBadge } from "@/components/CategoryIcon";
import { TransactionRow } from "@/components/TransactionRow";
import {
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeMonthlySummary,
  getMonthTransactions,
} from "@/lib/analytics";
import { getActionableDueOccurrences } from "@/lib/recurring";
import { formatINR } from "@/lib/currency";
import {
  formatFullDate,
  formatMonthYear,
  formatShortDate,
  getTimeOfDayGreeting,
  getTodayDateString,
} from "@/lib/date";
import { getCategoryColor } from "@/lib/constants";

interface HomeScreenProps {
  onOpenAdd: (defaultType?: TransactionType) => void;
  onEditTransaction: (tx: Transaction) => void;
  onNavigateTab: (tab: AppTab) => void;
  onSelectCategoryFilter: (categoryId: string, monthKey: string) => void;
}

export function HomeScreen({
  onOpenAdd,
  onEditTransaction,
  onNavigateTab,
  onSelectCategoryFilter,
}: HomeScreenProps) {
  const {
    transactions,
    categories,
    budgets,
    recurring,
    settings,
    isOnline,
    selectedMonth,
    setSelectedMonth,
    recordScheduledOccurrence,
    skipScheduledOccurrence,
    showToast,
  } = useFinance();

  const todayStr = getTodayDateString();
  const greeting = getTimeOfDayGreeting();
  const displayGreeting = settings.userName.trim()
    ? `${greeting}, ${settings.userName.trim()}`
    : greeting;

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const summary = useMemo(
    () => computeMonthlySummary(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const overallBudget = useMemo(
    () => budgets.find((b) => b.scope === "overall") ?? null,
    [budgets]
  );

  const budgetProgress = useMemo(() => {
    if (!overallBudget) return null;
    return computeBudgetProgress(
      overallBudget,
      summary.totalExpensesPaise,
      selectedMonth
    );
  }, [overallBudget, summary.totalExpensesPaise, selectedMonth]);

  const breakdown = useMemo(
    () => computeCategoryBreakdown(transactions, categories, selectedMonth),
    [transactions, categories, selectedMonth]
  );

  const recentTransactions = useMemo(
    () => getMonthTransactions(transactions, selectedMonth).slice(0, 5),
    [transactions, selectedMonth]
  );

  const dueOccurrences = useMemo(
    () => getActionableDueOccurrences(recurring, transactions, todayStr),
    [recurring, transactions, todayStr]
  );

  const handleRecordDue = async (
    occ: ReturnType<typeof getActionableDueOccurrences>[number]
  ) => {
    await recordScheduledOccurrence(occ);
    showToast(`Recorded "${occ.rule.title}" (${formatINR(occ.rule.amountPaise)})`, "success");
  };

  const handleSkipDue = async (ruleId: string, date: string, title: string) => {
    await skipScheduledOccurrence(ruleId, date);
    showToast(`Skipped "${title}" for ${formatShortDate(date)}`, "neutral");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/icon-192.png"
              alt="MoneyGoes app icon"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl border border-[var(--border-subtle)] shadow-xs"
            />
            <div className="min-w-0">
              <p className="caption-2 text-[var(--text-secondary)]">
                {formatFullDate(todayStr)}
              </p>
              <h1 className="heading-5 mt-0.5 text-[var(--text-primary)] truncate">
                {displayGreeting}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span
                title="Working offline using local device storage"
                className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2.5 py-1 caption-4 text-[var(--text-secondary)]"
              >
                <WifiOff className="h-3.5 w-3.5" strokeWidth={1.85} />
                Offline
              </span>
            )}
            <button
              type="button"
              onClick={() => onNavigateTab("settings")}
              aria-label="Open settings"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.95] focus-visible:ring-2"
            >
              <Settings className="h-[18px] w-[18px]" strokeWidth={1.85} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <MonthSelector monthKey={selectedMonth} onChange={setSelectedMonth} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => onOpenAdd("expense")}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.97] focus-visible:ring-2"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.2} />
              Expense
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd("income")}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-4 py-2 text-[var(--text-primary)] button-sm transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.97] focus-visible:ring-2"
            >
              <Plus className="h-4 w-4 shrink-0 text-[var(--semantic-income)]" strokeWidth={2.2} />
              Income
            </button>
          </div>
        </div>
      </header>

      {/* Financial Overview */}
      <section aria-label="Financial overview" className="space-y-3">
        {/* Hero Available Balance Card */}
        <article className="surface-card rounded-3xl p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="caption-1 text-[var(--text-secondary)]">
                Available Balance
              </p>
              <p
                className={`heading-3 tabular-nums-money mt-2 ${
                  summary.availableBalancePaise < 0
                    ? "text-[var(--semantic-expense)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                {formatINR(summary.availableBalancePaise)}
              </p>
              <p className="caption-5 mt-1 text-[var(--text-tertiary)]">
                Income minus expenses for {formatMonthYear(selectedMonth)}
              </p>
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              <Wallet className="h-5 w-5" strokeWidth={1.75} />
            </div>
          </div>

          {/* 3-metric inner grid: Income & Expenses side by side on iPhone, Savings full-width below (3 cols on sm+) */}
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="surface-well rounded-2xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="caption-4 text-[var(--text-secondary)]">
                  Total Income
                </span>
                <ArrowDownLeft
                  className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-income)]"
                  strokeWidth={2}
                />
              </div>
              <p className="title-3 sm:title-2 tabular-nums-money mt-1 text-[var(--semantic-income)] truncate">
                {formatINR(summary.totalIncomePaise)}
              </p>
            </div>

            <div className="surface-well rounded-2xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="caption-4 text-[var(--text-secondary)]">
                  Total Expenses
                </span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-[var(--semantic-expense)]"
                  strokeWidth={2}
                />
              </div>
              <p className="title-3 sm:title-2 tabular-nums-money mt-1 text-[var(--text-primary)] truncate">
                {formatINR(summary.totalExpensesPaise)}
              </p>
            </div>

            <div className="surface-well col-span-2 sm:col-span-1 rounded-2xl p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="caption-4 text-[var(--text-secondary)]">
                  Savings
                </span>
                <PiggyBank
                  className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
                  strokeWidth={1.85}
                />
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="title-3 sm:title-2 tabular-nums-money text-[var(--text-primary)] truncate">
                  {formatINR(summary.savingsPaise)}
                </p>
                {summary.savingsRate !== null && (
                  <span className="caption-4 shrink-0 text-[var(--text-tertiary)] tabular-nums-money">
                    {summary.savingsRate}% saved
                  </span>
                )}
              </div>
            </div>
          </div>
        </article>
      </section>

      {/* Monthly Spending & Budget */}
      <section aria-label="Monthly spending">
        <article className="surface-card rounded-3xl p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="title-2 text-[var(--text-primary)]">
                Monthly Spending
              </h2>
              <p className="caption-5 text-[var(--text-secondary)]">
                {formatMonthYear(selectedMonth)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("budgets")}
              className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-1.5 caption-3 text-[var(--text-primary)] transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.97]"
            >
              {overallBudget ? "Manage" : "Set budget"}
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          </div>

          {budgetProgress && budgetProgress.isActiveForMonth ? (
            <div className="space-y-4">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="heading-5 tabular-nums-money text-[var(--text-primary)]">
                    {formatINR(budgetProgress.spentPaise)}
                  </p>
                  <p className="caption-2 text-[var(--text-secondary)] tabular-nums-money">
                    of {formatINR(budgetProgress.limitPaise)} monthly budget
                  </p>
                </div>
                <div className="text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 caption-3 tabular-nums-money ${
                      budgetProgress.status === "exceeded"
                        ? "bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)]"
                        : budgetProgress.status === "warning"
                        ? "bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]"
                        : "bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]"
                    }`}
                  >
                    {budgetProgress.status !== "ok" && (
                      <AlertTriangle className="h-3 w-3" strokeWidth={2.2} />
                    )}
                    {budgetProgress.percentUsed}% used
                  </span>
                </div>
              </div>

              <ProgressBar
                percent={budgetProgress.barPercent}
                status={budgetProgress.status}
                heightClass="h-2.5"
                label="Monthly budget progress"
              />

              <div className="flex items-center justify-between caption-2">
                <span className="text-[var(--text-secondary)]">
                  {budgetProgress.remainingPaise >= 0
                    ? "Remaining budget"
                    : "Exceeded budget"}
                </span>
                <span
                  className={`body-4 tabular-nums-money ${
                    budgetProgress.remainingPaise < 0
                      ? "text-[var(--semantic-expense)]"
                      : "text-[var(--text-primary)]"
                  }`}
                >
                  {formatINR(Math.abs(budgetProgress.remainingPaise))}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <p className="heading-5 tabular-nums-money text-[var(--text-primary)]">
                  {formatINR(summary.totalExpensesPaise)}
                </p>
                <span className="caption-4 text-[var(--text-tertiary)]">
                  {overallBudget
                    ? `Budget starts ${formatMonthYear(overallBudget.startMonth)}`
                    : "No monthly budget set"}
                </span>
              </div>
              <p className="body-6 text-[var(--text-secondary)]">
                Set a monthly spending limit to track remaining room and receive calm alerts as you approach it.
              </p>
            </div>
          )}
        </article>
      </section>

      {/* Due Recurring Transactions Reminder (Only shown when actionable) */}
      {dueOccurrences.length > 0 && (
        <section aria-label="Due scheduled transactions">
          <article className="surface-card rounded-3xl p-4 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <CalendarClock
                  className="h-4 w-4 text-[var(--semantic-warning)]"
                  strokeWidth={2}
                />
                <h2 className="title-3 text-[var(--text-primary)]">
                  Scheduled due ({dueOccurrences.length})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("transactions")}
                className="caption-3 text-[var(--accent-blue)] hover:opacity-80"
              >
                Review all
              </button>
            </div>

            <div className="space-y-2">
              {dueOccurrences.slice(0, 3).map((occ) => {
                const cat = categoryMap.get(occ.rule.categoryId);
                return (
                  <div
                    key={occ.key}
                    className="surface-well flex items-center justify-between gap-3 rounded-2xl p-3"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryBadge category={cat} size="sm" />
                      <div className="min-w-0">
                        <p className="body-4 truncate text-[var(--text-primary)]">
                          {occ.rule.title}
                        </p>
                        <p className="caption-5 text-[var(--text-secondary)]">
                          {occ.status === "overdue" ? "Overdue" : "Due today"} ·{" "}
                          {formatShortDate(occ.date)} ·{" "}
                          <span className="tabular-nums-money">
                            {formatINR(occ.rule.amountPaise)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRecordDue(occ)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-2.5 text-[var(--accent-ink)] button-xsm transition-apple active:scale-[0.96]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                        Record
                      </button>
                      <button
                        type="button"
                        aria-label={`Skip ${occ.rule.title}`}
                        onClick={() =>
                          handleSkipDue(occ.rule.id, occ.date, occ.rule.title)
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)] active:scale-[0.96]"
                      >
                        <X className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        </section>
      )}

      {/* Spending Breakdown */}
      <section aria-label="Spending breakdown">
        <article className="surface-card rounded-3xl p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="title-2 text-[var(--text-primary)]">
              Spending Breakdown
            </h2>
            {breakdown.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab("analytics")}
                className="inline-flex items-center gap-0.5 caption-3 text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)]"
              >
                Analytics
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            )}
          </div>

          {breakdown.length === 0 ? (
            <p className="body-6 text-[var(--text-secondary)]">
              Expenses recorded in {formatMonthYear(selectedMonth)} will appear grouped by category here.
            </p>
          ) : (
            <div className="space-y-3">
              {breakdown.slice(0, 5).map((item) => {
                const color = getCategoryColor(item.category?.color ?? "slate");
                return (
                  <button
                    key={item.categoryId}
                    type="button"
                    onClick={() =>
                      onSelectCategoryFilter(item.categoryId, selectedMonth)
                    }
                    className="group block w-full rounded-2xl p-2 -mx-2 text-left transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.99]"
                  >
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CategoryBadge category={item.category} size="sm" />
                        <span className="body-5 truncate text-[var(--text-primary)]">
                          {item.categoryName}
                        </span>
                      </div>
                      <div className="shrink-0 text-right tabular-nums-money">
                        <span className="body-4 text-[var(--text-primary)]">
                          {formatINR(item.amountPaise)}
                        </span>
                        <span className="caption-5 ml-2 text-[var(--text-tertiary)]">
                          {item.percentage}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-surface-secondary)]">
                      <div
                        className={`h-full w-full origin-left rounded-full ${color.dotClass} transition-sheet`}
                        style={{
                          transform: `scaleX(${Math.min(1, item.percentage / 100)})`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </article>
      </section>

      {/* Recent Transactions */}
      <section aria-label="Recent transactions">
        <div className="flex items-center justify-between gap-2 mb-3 px-1">
          <h2 className="title-2 text-[var(--text-primary)]">
            Recent Transactions
          </h2>
          {recentTransactions.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigateTab("transactions")}
              className="inline-flex items-center gap-0.5 caption-3 text-[var(--accent-blue)] transition-apple hover:opacity-80"
            >
              See all
              <ChevronRight className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          )}
        </div>

        {recentTransactions.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" strokeWidth={1.75} />}
            title="No transactions yet"
            description={`Start logging your expenses or income for ${formatMonthYear(selectedMonth)}. Each entry takes under ten seconds.`}
            actionLabel="Add first transaction"
            onAction={() => onOpenAdd("expense")}
          />
        ) : (
          <div className="surface-card rounded-3xl p-2 divide-y divide-[var(--border-subtle)]">
            {recentTransactions.map((tx) => (
              <div key={tx.id} className="py-0.5 first:pt-0 last:pb-0">
                <TransactionRow
                  transaction={tx}
                  category={categoryMap.get(tx.categoryId)}
                  onSelect={onEditTransaction}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
