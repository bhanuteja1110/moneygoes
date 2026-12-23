"use client";

import React, { useMemo, useState } from "react";
import {
  Calendar,
  CalendarClock,
  Check,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from "lucide-react";
import type {
  PaymentMethod,
  Transaction,
  TransactionFilters,
  TransactionType,
} from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { TransactionRow } from "@/components/TransactionRow";
import { CategoryBadge } from "@/components/CategoryIcon";
import { EmptyState } from "@/components/ui/EmptyState";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MonthSelector } from "@/components/ui/MonthSelector";
import {
  filterTransactions,
  groupTransactionsByDate,
} from "@/lib/analytics";
import { getScheduledOccurrencesForMonth } from "@/lib/recurring";
import { formatINR } from "@/lib/currency";
import {
  formatDateGroupLabel,
  formatMonthYear,
  formatShortDate,
  getTodayDateString,
} from "@/lib/date";
import { PAYMENT_METHODS } from "@/lib/constants";

interface TransactionsScreenProps {
  filters: TransactionFilters;
  onFiltersChange: (next: TransactionFilters) => void;
  onResetFilters: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onOpenAdd: (defaultType?: TransactionType) => void;
  onOpenRecurringManager: () => void;
}

export function TransactionsScreen({
  filters,
  onFiltersChange,
  onResetFilters,
  onEditTransaction,
  onOpenAdd,
  onOpenRecurringManager,
}: TransactionsScreenProps) {
  const {
    transactions,
    categories,
    recurring,
    selectedMonth,
    setSelectedMonth,
    deleteTransaction,
    recordScheduledOccurrence,
    skipScheduledOccurrence,
    unskipScheduledOccurrence,
    showToast,
  } = useFinance();

  const [viewMode, setViewMode] = useState<"completed" | "scheduled">(
    "completed"
  );
  const [showFiltersPanel, setShowFiltersPanel] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [busyDelete, setBusyDelete] = useState(false);

  const todayStr = getTodayDateString();
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filtered = useMemo(
    () => filterTransactions(transactions, filters, todayStr),
    [transactions, filters, todayStr]
  );

  const grouped = useMemo(() => groupTransactionsByDate(filtered), [filtered]);

  const filteredTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of filtered) {
      if (tx.type === "income") income += tx.amountPaise;
      else expense += tx.amountPaise;
    }
    return { income, expense };
  }, [filtered]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.type !== "all") count += 1;
    if (filters.categoryId !== "all") count += 1;
    if (filters.paymentMethod !== "all") count += 1;
    if (filters.datePreset !== "all") count += 1;
    return count;
  }, [filters]);

  const scheduledForMonth = useMemo(
    () =>
      getScheduledOccurrencesForMonth(
        recurring,
        transactions,
        selectedMonth,
        todayStr
      ),
    [recurring, transactions, selectedMonth, todayStr]
  );

  const pendingScheduledCount = useMemo(
    () =>
      scheduledForMonth.filter(
        (s) =>
          s.status === "due_today" ||
          s.status === "overdue" ||
          s.status === "upcoming"
      ).length,
    [scheduledForMonth]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyDelete(true);
    try {
      await deleteTransaction(deleteTarget.id);
      showToast(`Deleted "${deleteTarget.title}"`, "neutral");
      setDeleteTarget(null);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="heading-5 text-[var(--text-primary)]">Transactions</h1>
          <p className="caption-2 text-[var(--text-secondary)]">
            {viewMode === "completed"
              ? `${filtered.length} completed ${filtered.length === 1 ? "entry" : "entries"}`
              : `${scheduledForMonth.length} scheduled in ${formatMonthYear(selectedMonth)}`}
          </p>
        </div>

        {/* Completed vs Scheduled segmented control */}
        <div
          role="tablist"
          aria-label="Transaction status view"
          className="inline-flex max-w-full shrink-0 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "completed"}
            onClick={() => setViewMode("completed")}
            className={`rounded-lg px-3 py-1.5 caption-3 transition-apple ${
              viewMode === "completed"
                ? "bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Completed
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={viewMode === "scheduled"}
            onClick={() => setViewMode("scheduled")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 caption-3 transition-apple ${
              viewMode === "scheduled"
                ? "bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Scheduled
            {pendingScheduledCount > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-semibold ${
                  viewMode === "scheduled"
                    ? "bg-white/20 dark:bg-black/20"
                    : "bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]"
                }`}
              >
                {pendingScheduledCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {viewMode === "completed" ? (
        <>
          {/* Search + Filter Toggle */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-tertiary)]"
                strokeWidth={2}
              />
              <input
                type="search"
                aria-label="Search transactions by title"
                placeholder="Search transactions"
                value={filters.search}
                onChange={(e) =>
                  onFiltersChange({ ...filters, search: e.target.value })
                }
                className="body-3 w-full min-h-12 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] pl-10 pr-9 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-apple focus:border-[var(--border-strong)] focus:outline-none"
              />
              {filters.search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => onFiltersChange({ ...filters, search: "" })}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFiltersPanel((v) => !v)}
              aria-expanded={showFiltersPanel}
              aria-label="Toggle filters"
              className={`relative flex h-12 shrink-0 items-center gap-2 rounded-2xl border px-3.5 transition-apple active:scale-[0.97] ${
                showFiltersPanel || activeFilterCount > 0
                  ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-secondary)]"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" strokeWidth={1.85} />
              <span className="button-sm hidden sm:inline">Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 dark:bg-black/20 px-1 caption-4">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Quick Type Pills */}
          <div className="flex items-center gap-2 overflow-x-auto touch-pan-x no-scrollbar pb-1">
            {(["all", "expense", "income"] as const).map((t) => {
              const active = filters.type === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onFiltersChange({ ...filters, type: t })}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 caption-3 transition-apple active:scale-[0.97] ${
                    active
                      ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t === "all" ? "All types" : t === "expense" ? "Expenses" : "Income"}
                </button>
              );
            })}

            {(activeFilterCount > 0 || filters.search) && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--bg-surface-secondary)] px-3 py-1.5 caption-3 text-[var(--accent-blue)] transition-apple hover:opacity-80"
              >
                <RotateCcw className="h-3 w-3" strokeWidth={2} />
                Reset
              </button>
            )}
          </div>

          {/* Expanded Filter Panel */}
          {showFiltersPanel && (
            <section
              aria-label="Transaction filters"
              className="surface-card rounded-3xl p-4 space-y-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Category Filter */}
                <div>
                  <label
                    htmlFor="filter-category"
                    className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="filter-category"
                    value={filters.categoryId}
                    onChange={(e) =>
                      onFiltersChange({ ...filters, categoryId: e.target.value })
                    }
                    className="body-3 w-full min-h-10 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                  >
                    <option value="all">All categories</option>
                    <optgroup label="Expenses">
                      {categories
                        .filter((c) => c.type === "expense")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </optgroup>
                    <optgroup label="Income">
                      {categories
                        .filter((c) => c.type === "income")
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </optgroup>
                  </select>
                </div>

                {/* Payment Method Filter */}
                <div>
                  <label
                    htmlFor="filter-payment"
                    className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                  >
                    Payment method
                  </label>
                  <select
                    id="filter-payment"
                    value={filters.paymentMethod}
                    onChange={(e) =>
                      onFiltersChange({
                        ...filters,
                        paymentMethod: e.target.value as "all" | PaymentMethod,
                      })
                    }
                    className="body-3 w-full min-h-10 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                  >
                    <option value="all">All methods</option>
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.value} value={pm.value}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Date Range */}
              <div>
                <span className="caption-3 block text-[var(--text-secondary)] mb-2">
                  Date range
                </span>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { id: "all", label: "All dates" },
                      { id: "this_month", label: "This month" },
                      { id: "last_month", label: "Last month" },
                      { id: "custom", label: "Custom range" },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onFiltersChange({
                          ...filters,
                          datePreset: preset.id,
                          startDate:
                            preset.id === "custom" ? filters.startDate : "",
                          endDate:
                            preset.id === "custom" ? filters.endDate : "",
                        })
                      }
                      className={`rounded-xl border px-3 py-1.5 caption-3 transition-apple ${
                        filters.datePreset === preset.id
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                {filters.datePreset === "custom" && (
                  <div className="mt-3 grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
                    <div className="min-w-0">
                      <label
                        htmlFor="filter-start-date"
                        className="caption-4 block text-[var(--text-secondary)] mb-1"
                      >
                        From
                      </label>
                      <input
                        id="filter-start-date"
                        type="date"
                        value={filters.startDate}
                        onChange={(e) =>
                          onFiltersChange({
                            ...filters,
                            startDate: e.target.value,
                          })
                        }
                        className="body-3 block w-full min-w-0 max-w-full min-h-10 appearance-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-primary)]"
                      />
                    </div>
                    <div className="min-w-0">
                      <label
                        htmlFor="filter-end-date"
                        className="caption-4 block text-[var(--text-secondary)] mb-1"
                      >
                        To
                      </label>
                      <input
                        id="filter-end-date"
                        type="date"
                        value={filters.endDate}
                        onChange={(e) =>
                          onFiltersChange({
                            ...filters,
                            endDate: e.target.value,
                          })
                        }
                        className="body-3 block w-full min-w-0 max-w-full min-h-10 appearance-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-primary)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Filtered Summary Strip */}
          {filtered.length > 0 && (
            <div className="surface-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3">
              <div>
                <p className="caption-5 text-[var(--text-tertiary)]">Expenses</p>
                <p className="body-4 tabular-nums-money text-[var(--text-primary)]">
                  {formatINR(filteredTotals.expense)}
                </p>
              </div>
              <div className="h-6 w-px bg-[var(--border-subtle)]" aria-hidden="true" />
              <div className="text-right">
                <p className="caption-5 text-[var(--text-tertiary)]">Income</p>
                <p className="body-4 tabular-nums-money text-[var(--semantic-income)]">
                  {formatINR(filteredTotals.income)}
                </p>
              </div>
            </div>
          )}

          {/* Grouped Transactions List */}
          {grouped.length === 0 ? (
            <EmptyState
              icon={
                activeFilterCount > 0 || filters.search ? (
                  <Filter className="h-5 w-5" strokeWidth={1.75} />
                ) : (
                  <Calendar className="h-5 w-5" strokeWidth={1.75} />
                )
              }
              title={
                activeFilterCount > 0 || filters.search
                  ? "No matching transactions"
                  : "No transactions recorded"
              }
              description={
                activeFilterCount > 0 || filters.search
                  ? "Try clearing one or more filters to view your full history."
                  : "Record your daily expenses and income to build a clean chronological ledger."
              }
              actionLabel={
                activeFilterCount > 0 || filters.search
                  ? "Clear filters"
                  : "Add transaction"
              }
              onAction={
                activeFilterCount > 0 || filters.search
                  ? onResetFilters
                  : () => onOpenAdd("expense")
              }
            />
          ) : (
            <div className="space-y-4">
              {grouped.map((group) => (
                <section key={group.date} aria-label={group.date}>
                  <div className="mb-2 flex items-center justify-between gap-2 px-1">
                    <h2 className="caption-3 text-[var(--text-secondary)]">
                      {formatDateGroupLabel(group.date, todayStr)}
                    </h2>
                    <div className="flex items-center gap-3 tabular-nums-money">
                      {group.dailyIncomePaise > 0 && (
                        <span className="caption-4 text-[var(--semantic-income)]">
                          +{formatINR(group.dailyIncomePaise)}
                        </span>
                      )}
                      {group.dailyExpensePaise > 0 && (
                        <span className="caption-4 text-[var(--text-secondary)]">
                          Spent {formatINR(group.dailyExpensePaise)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="surface-card rounded-3xl p-2 divide-y divide-[var(--border-subtle)]">
                    {group.transactions.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center gap-1 py-0.5 first:pt-0 last:pb-0"
                      >
                        <div className="min-w-0 flex-1">
                          <TransactionRow
                            transaction={tx}
                            category={categoryMap.get(tx.categoryId)}
                            onSelect={onEditTransaction}
                            showDate={false}
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete ${tx.title}`}
                          onClick={() => setDeleteTarget(tx)}
                          className="mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[var(--text-tertiary)] transition-apple hover:bg-[var(--semantic-expense-bg)] hover:text-[var(--semantic-expense)] active:scale-[0.95] focus-visible:ring-2"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      ) : (
        /* Scheduled Recurring Occurrences View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <MonthSelector
              monthKey={selectedMonth}
              onChange={setSelectedMonth}
              compact
            />
            <button
              type="button"
              onClick={onOpenRecurringManager}
              className="min-h-10 shrink-0 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.97]"
            >
              Manage rules
            </button>
          </div>

          <div className="surface-well rounded-2xl px-4 py-3">
            <p className="caption-2 text-[var(--text-secondary)]">
              Scheduled recurring transactions stay separate from your actual balance until you mark them as recorded.
            </p>
          </div>

          {scheduledForMonth.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" strokeWidth={1.75} />}
              title="No scheduled transactions"
              description={`No recurring transactions are scheduled in ${formatMonthYear(selectedMonth)}. Add rent, subscriptions, or salary rules to track them clearly.`}
              actionLabel="Add recurring rule"
              onAction={onOpenRecurringManager}
            />
          ) : (
            <div className="surface-card rounded-3xl p-2 divide-y divide-[var(--border-subtle)]">
              {scheduledForMonth.map((occ) => {
                const cat = categoryMap.get(occ.rule.categoryId);
                const statusBadge =
                  occ.status === "recorded"
                    ? {
                        label: "Recorded",
                        cls: "bg-[var(--semantic-income-bg)] text-[var(--semantic-income)]",
                      }
                    : occ.status === "overdue"
                    ? {
                        label: "Overdue",
                        cls: "bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)]",
                      }
                    : occ.status === "due_today"
                    ? {
                        label: "Due today",
                        cls: "bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]",
                      }
                    : occ.status === "skipped"
                    ? {
                        label: "Skipped",
                        cls: "bg-[var(--bg-surface-secondary)] text-[var(--text-tertiary)]",
                      }
                    : {
                        label: "Scheduled",
                        cls: "bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)]",
                      };

                return (
                  <div
                    key={occ.key}
                    className="space-y-3 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryBadge category={cat} size="md" />
                        <div className="min-w-0">
                          <p className="body-4 truncate text-[var(--text-primary)]">
                            {occ.rule.title}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex shrink-0 rounded-full px-2 py-0.5 caption-4 ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                            <span className="caption-5 text-[var(--text-secondary)]">
                              {formatShortDate(occ.date)} ·{" "}
                              <span className="capitalize">
                                {occ.rule.frequency}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`body-4 shrink-0 tabular-nums-money ${
                          occ.rule.type === "income"
                            ? "text-[var(--semantic-income)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {occ.rule.type === "income"
                          ? formatINR(occ.rule.amountPaise, { signed: true })
                          : `-${formatINR(occ.rule.amountPaise)}`}
                      </span>
                    </div>

                    {occ.status !== "recorded" && occ.status !== "skipped" && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            await skipScheduledOccurrence(
                              occ.rule.id,
                              occ.date
                            );
                            showToast(`Skipped "${occ.rule.title}"`, "neutral");
                          }}
                          className="h-8 rounded-lg bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 caption-4 text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)] active:scale-[0.97]"
                        >
                          Skip
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await recordScheduledOccurrence(occ);
                            showToast(
                              `Recorded "${occ.rule.title}"`,
                              "success"
                            );
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--accent-primary)] px-3 text-[var(--accent-ink)] button-xsm transition-apple active:scale-[0.97]"
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={2.2} />
                          Record
                        </button>
                      </div>
                    )}

                    {occ.status === "skipped" && (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={async () => {
                            await unskipScheduledOccurrence(
                              occ.rule.id,
                              occ.date
                            );
                            showToast("Occurrence restored", "neutral");
                          }}
                          className="h-8 rounded-lg bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 caption-4 text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)]"
                        >
                          Restore
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transaction"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" (${formatINR(deleteTarget.amountPaise)})? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        busy={busyDelete}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
