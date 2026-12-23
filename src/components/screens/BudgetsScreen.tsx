"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Pencil,
  Plus,
  Target,
  Trash2,
} from "lucide-react";
import type { Budget } from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { MonthSelector } from "@/components/ui/MonthSelector";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { CategoryBadge } from "@/components/CategoryIcon";
import {
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeMonthlySummary,
} from "@/lib/analytics";
import {
  formatINR,
  paiseToInputString,
  parseRupeesToPaise,
} from "@/lib/currency";
import {
  formatMonthYear,
  isValidMonthKey,
} from "@/lib/date";

export function BudgetsScreen() {
  const {
    transactions,
    categories,
    budgets,
    selectedMonth,
    setSelectedMonth,
    upsertBudget,
    deleteBudget,
    showToast,
  } = useFinance();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetScope, setSheetScope] = useState<"overall" | "category">("overall");
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [categoryId, setCategoryId] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [startMonth, setStartMonth] = useState(selectedMonth);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDeleteBudget, setConfirmDeleteBudget] = useState<Budget | null>(
    null
  );

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const summary = useMemo(
    () => computeMonthlySummary(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const breakdownMap = useMemo(() => {
    const items = computeCategoryBreakdown(transactions, categories, selectedMonth);
    return new Map(items.map((item) => [item.categoryId, item.amountPaise]));
  }, [transactions, categories, selectedMonth]);

  const overallBudget = useMemo(
    () => budgets.find((b) => b.scope === "overall") ?? null,
    [budgets]
  );

  const overallProgress = useMemo(() => {
    if (!overallBudget) return null;
    return computeBudgetProgress(
      overallBudget,
      summary.totalExpensesPaise,
      selectedMonth
    );
  }, [overallBudget, summary.totalExpensesPaise, selectedMonth]);

  const categoryBudgets = useMemo(() => {
    return budgets
      .filter((b) => b.scope === "category" && b.categoryId)
      .map((budget) => {
        const spent = breakdownMap.get(budget.categoryId!) ?? 0;
        return {
          budget,
          category: categoryMap.get(budget.categoryId!),
          progress: computeBudgetProgress(budget, spent, selectedMonth),
        };
      })
      .sort((a, b) => b.progress.percentUsed - a.progress.percentUsed);
  }, [budgets, breakdownMap, categoryMap, selectedMonth]);

  const unbudgetedCategories = useMemo(() => {
    const budgetedIds = new Set(
      budgets
        .filter((b) => b.scope === "category" && b.categoryId)
        .map((b) => b.categoryId!)
    );
    return expenseCategories.filter((c) => !budgetedIds.has(c.id));
  }, [budgets, expenseCategories]);

  const openOverallEditor = () => {
    setSheetScope("overall");
    setEditingBudget(overallBudget);
    setCategoryId("");
    setAmountRaw(
      overallBudget ? paiseToInputString(overallBudget.amountPaise) : ""
    );
    setStartMonth(overallBudget ? overallBudget.startMonth : selectedMonth);
    setError(null);
    setSheetOpen(true);
  };

  const openNewCategoryBudget = () => {
    setSheetScope("category");
    setEditingBudget(null);
    setCategoryId(unbudgetedCategories[0]?.id ?? "");
    setAmountRaw("");
    setStartMonth(selectedMonth);
    setError(null);
    setSheetOpen(true);
  };

  const openEditCategoryBudget = (budget: Budget) => {
    setSheetScope("category");
    setEditingBudget(budget);
    setCategoryId(budget.categoryId ?? "");
    setAmountRaw(paiseToInputString(budget.amountPaise));
    setStartMonth(budget.startMonth);
    setError(null);
    setSheetOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = parseRupeesToPaise(amountRaw);
    if (!amountPaise) {
      setError("Enter a valid budget amount greater than ₹0.");
      return;
    }
    if (!isValidMonthKey(startMonth)) {
      setError("Select a valid budget start month.");
      return;
    }
    if (sheetScope === "category" && !categoryId) {
      setError("Select an expense category.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await upsertBudget({
        scope: sheetScope,
        categoryId: sheetScope === "category" ? categoryId : undefined,
        amountPaise,
        startMonth,
      });
      setSheetOpen(false);
      showToast(
        sheetScope === "overall"
          ? `Monthly budget set to ${formatINR(amountPaise)}`
          : `Category budget saved (${formatINR(amountPaise)})`,
        "success"
      );
    } catch {
      setError("Could not save budget. Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteBudget) return;
    setSaving(true);
    try {
      await deleteBudget(confirmDeleteBudget.id);
      setConfirmDeleteBudget(null);
      setSheetOpen(false);
      showToast("Budget removed", "neutral");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-4">
        <div>
          <h1 className="heading-5 text-[var(--text-primary)]">Budgets</h1>
          <p className="caption-2 text-[var(--text-secondary)]">
            Gentle limits that guide spending without blocking your entries
          </p>
        </div>
        <MonthSelector monthKey={selectedMonth} onChange={setSelectedMonth} />
      </header>

      {/* Overall Monthly Budget Card */}
      <section aria-label="Monthly budget">
        <article className="surface-card rounded-3xl p-4 min-[390px]:p-6">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="title-2 text-[var(--text-primary)]">
                Monthly Budget
              </h2>
              <p className="caption-5 text-[var(--text-secondary)]">
                {overallBudget
                  ? `Active from ${formatMonthYear(overallBudget.startMonth)}`
                  : "Overall monthly spending limit"}
              </p>
            </div>
            <button
              type="button"
              onClick={openOverallEditor}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 caption-3 text-[var(--text-primary)] transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.97]"
            >
              {overallBudget ? (
                <>
                  <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                  Edit
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                  Set limit
                </>
              )}
            </button>
          </div>

          {overallProgress ? (
            overallProgress.isActiveForMonth ? (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="surface-well min-w-0 rounded-2xl p-2.5 min-[390px]:p-3">
                    <p className="caption-5 truncate text-[var(--text-secondary)]">Limit</p>
                    <p className="body-4 tabular-nums-money mt-0.5 truncate text-[var(--text-primary)]">
                      {formatINR(overallProgress.limitPaise)}
                    </p>
                  </div>
                  <div className="surface-well min-w-0 rounded-2xl p-2.5 min-[390px]:p-3">
                    <p className="caption-5 truncate text-[var(--text-secondary)]">Spent</p>
                    <p className="body-4 tabular-nums-money mt-0.5 truncate text-[var(--text-primary)]">
                      {formatINR(overallProgress.spentPaise)}
                    </p>
                  </div>
                  <div className="surface-well min-w-0 rounded-2xl p-2.5 min-[390px]:p-3">
                    <p className="caption-5 truncate text-[var(--text-secondary)]">
                      {overallProgress.remainingPaise >= 0
                        ? "Remaining"
                        : "Exceeded"}
                    </p>
                    <p
                      className={`body-4 tabular-nums-money mt-0.5 truncate ${
                        overallProgress.remainingPaise < 0
                          ? "text-[var(--semantic-expense)]"
                          : "text-[var(--semantic-income)]"
                      }`}
                    >
                      {formatINR(Math.abs(overallProgress.remainingPaise))}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between caption-3">
                    <span className="text-[var(--text-secondary)]">Usage</span>
                    <span className="tabular-nums-money text-[var(--text-primary)]">
                      {overallProgress.percentUsed}%
                    </span>
                  </div>
                  <ProgressBar
                    percent={overallProgress.barPercent}
                    status={overallProgress.status}
                    heightClass="h-2.5"
                    label="Overall monthly budget usage"
                  />
                </div>

                {overallProgress.status === "warning" && (
                  <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--semantic-warning-bg)] px-3.5 py-3 text-[var(--semantic-warning)]">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={2}
                    />
                    <p className="caption-1">
                      You have used {overallProgress.percentUsed}% of your monthly budget with{" "}
                      {formatINR(overallProgress.remainingPaise)} remaining.
                    </p>
                  </div>
                )}

                {overallProgress.status === "exceeded" && (
                  <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--semantic-expense-bg)] px-3.5 py-3 text-[var(--semantic-expense)]">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0"
                      strokeWidth={2}
                    />
                    <p className="caption-1">
                      Monthly spending exceeded your limit by{" "}
                      {formatINR(Math.abs(overallProgress.remainingPaise))}. You can continue recording expenses normally.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="surface-well rounded-2xl p-4 space-y-2">
                <p className="body-4 text-[var(--text-primary)]">
                  Budget starts in {formatMonthYear(overallProgress.budget.startMonth)}
                </p>
                <p className="caption-2 text-[var(--text-secondary)]">
                  Your {formatINR(overallProgress.limitPaise)} limit does not apply to{" "}
                  {formatMonthYear(selectedMonth)}. Edit the start month if you would like to include earlier months.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-3">
              <p className="body-6 text-[var(--text-secondary)]">
                Set an overall monthly spending budget to monitor your pace across{" "}
                {formatMonthYear(selectedMonth)} and future months.
              </p>
              <button
                type="button"
                onClick={openOverallEditor}
                className="min-h-10 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.98]"
              >
                Set monthly budget
              </button>
            </div>
          )}
        </article>
      </section>

      {/* Category Budgets Section */}
      <section aria-label="Category budgets" className="space-y-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <h2 className="title-2 text-[var(--text-primary)]">
              Category Budgets
            </h2>
            <p className="caption-5 text-[var(--text-secondary)]">
              Individual spending limits per expense category
            </p>
          </div>
          {unbudgetedCategories.length > 0 && (
            <button
              type="button"
              onClick={openNewCategoryBudget}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.97]"
            >
              <Plus className="h-4 w-4 shrink-0" strokeWidth={2.2} />
              Add limit
            </button>
          )}
        </div>

        {categoryBudgets.length === 0 ? (
          <EmptyState
            icon={<Target className="h-5 w-5" strokeWidth={1.75} />}
            title="No category budgets yet"
            description="Create targeted monthly limits for Food & Dining, Shopping, Transportation, or Entertainment to stay mindful."
            actionLabel="Add category budget"
            onAction={openNewCategoryBudget}
          />
        ) : (
          <div className="space-y-3">
            {categoryBudgets.map(({ budget, category, progress }) => (
              <article
                key={budget.id}
                className="surface-card rounded-3xl p-4 sm:p-5 transition-apple"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryBadge category={category} size="md" />
                    <div className="min-w-0">
                      <h3 className="title-3 truncate text-[var(--text-primary)]">
                        {category?.name ?? "Category"}
                      </h3>
                      <p className="caption-5 text-[var(--text-secondary)]">
                        {progress.isActiveForMonth
                          ? `${formatINR(progress.spentPaise)} of ${formatINR(progress.limitPaise)}`
                          : `Starts ${formatMonthYear(budget.startMonth)}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {progress.isActiveForMonth && (
                      <span
                        className={`rounded-full px-2.5 py-1 caption-4 tabular-nums-money ${
                          progress.status === "exceeded"
                            ? "bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)]"
                            : progress.status === "warning"
                            ? "bg-[var(--semantic-warning-bg)] text-[var(--semantic-warning)]"
                            : "bg-[var(--bg-surface-secondary)] text-[var(--text-primary)]"
                        }`}
                      >
                        {progress.percentUsed}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditCategoryBudget(budget)}
                      aria-label={`Edit ${category?.name ?? "category"} budget`}
                      className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)] active:scale-[0.95]"
                    >
                      <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                    </button>
                  </div>
                </div>

                {progress.isActiveForMonth && (
                  <>
                    <ProgressBar
                      percent={progress.barPercent}
                      status={progress.status}
                      heightClass="h-2"
                      label={`${category?.name ?? "Category"} budget usage`}
                    />
                    <div className="mt-2.5 flex items-center justify-between gap-2 caption-4">
                      <span className="text-[var(--text-secondary)]">
                        {progress.remainingPaise >= 0
                          ? `${formatINR(progress.remainingPaise)} remaining`
                          : `Exceeded by ${formatINR(Math.abs(progress.remainingPaise))}`}
                      </span>
                      {progress.status === "warning" && (
                        <span className="text-[var(--semantic-warning)]">
                          Approaching limit
                        </span>
                      )}
                      {progress.status === "exceeded" && (
                        <span className="text-[var(--semantic-expense)]">
                          Over budget
                        </span>
                      )}
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Budget Create / Edit Bottom Sheet */}
      <BottomSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={
          sheetScope === "overall"
            ? editingBudget
              ? "Edit monthly budget"
              : "Set monthly budget"
            : editingBudget
            ? "Edit category budget"
            : "Add category budget"
        }
        subtitle="Budgets guide your spending and never block recording new expenses"
        footer={
          <div className="flex items-center gap-3">
            {editingBudget && (
              <button
                type="button"
                onClick={() => setConfirmDeleteBudget(editingBudget)}
                aria-label="Remove budget"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)] transition-apple hover:opacity-85 active:scale-[0.96]"
              >
                <Trash2 className="h-5 w-5" strokeWidth={1.85} />
              </button>
            )}
            <button
              type="submit"
              form="budget-form"
              disabled={saving}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-md transition-apple hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
            >
              <Check className="h-4 w-4" strokeWidth={2.2} />
              {saving ? "Saving..." : "Save budget"}
            </button>
          </div>
        }
      >
        <form id="budget-form" onSubmit={handleSave} className="space-y-4 pt-1">
          {sheetScope === "category" && (
            <div>
              <label
                htmlFor="budget-category"
                className="caption-3 block text-[var(--text-secondary)] mb-1.5"
              >
                Expense category
              </label>
              {editingBudget ? (
                <div className="surface-well flex items-center gap-3 rounded-xl px-3 py-2.5">
                  <CategoryBadge
                    category={categoryMap.get(editingBudget.categoryId ?? "")}
                    size="sm"
                  />
                  <span className="body-4 text-[var(--text-primary)]">
                    {categoryMap.get(editingBudget.categoryId ?? "")?.name ??
                      "Category"}
                  </span>
                </div>
              ) : (
                <select
                  id="budget-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  {unbudgetedCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-4">
            <label
              htmlFor="budget-amount"
              className="caption-3 block text-[var(--text-secondary)] mb-2"
            >
              Monthly limit (INR)
            </label>
            <div className="flex min-w-0 items-baseline gap-2">
              <span className="heading-4 shrink-0 text-[var(--text-primary)]">₹</span>
              <input
                id="budget-amount"
                type="text"
                inputMode="decimal"
                placeholder={sheetScope === "overall" ? "25,000" : "3,000"}
                value={amountRaw}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9.,]/g, "");
                  setAmountRaw(clean);
                  setError(null);
                }}
                className="heading-4 tabular-nums-money min-w-0 flex-1 w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="budget-start-month"
              className="caption-3 block text-[var(--text-secondary)] mb-1.5"
            >
              Budget start month
            </label>
            <input
              id="budget-start-month"
              type="month"
              value={startMonth}
              onChange={(e) => setStartMonth(e.target.value)}
              className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
            />
            <p className="caption-5 mt-1.5 text-[var(--text-tertiary)]">
              Applies from this month onward across month and year changes.
            </p>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--semantic-expense-bg)] px-3 py-2 caption-1 text-[var(--semantic-expense)]"
            >
              {error}
            </p>
          )}
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(confirmDeleteBudget)}
        title="Remove budget"
        description={
          confirmDeleteBudget?.scope === "overall"
            ? "Remove your overall monthly budget? Your recorded transactions will not be affected."
            : "Remove this category budget? Your recorded transactions will not be affected."
        }
        confirmLabel="Remove"
        destructive
        busy={saving}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteBudget(null)}
      />
    </div>
  );
}
