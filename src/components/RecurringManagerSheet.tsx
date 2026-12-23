"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  Check,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
} from "lucide-react";
import type {
  PaymentMethod,
  RecurringFrequency,
  RecurringRule,
  TransactionType,
} from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CategoryBadge } from "@/components/CategoryIcon";
import { PAYMENT_METHODS, RECURRING_FREQUENCIES } from "@/lib/constants";
import {
  formatINR,
  paiseToInputString,
  parseRupeesToPaise,
} from "@/lib/currency";
import {
  formatShortDate,
  getTodayDateString,
  isValidDateString,
} from "@/lib/date";
import { getNextOccurrenceDate } from "@/lib/recurring";

interface RecurringManagerSheetProps {
  open: boolean;
  onClose: () => void;
}

export function RecurringManagerSheet({
  open,
  onClose,
}: RecurringManagerSheetProps) {
  const {
    recurring,
    categories,
    settings,
    addRecurringRule,
    updateRecurringRule,
    deleteRecurringRule,
    showToast,
  } = useFinance();

  const [mode, setMode] = useState<"list" | "create" | "edit">("list");
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);

  const [type, setType] = useState<TransactionType>("expense");
  const [title, setTitle] = useState("");
  const [amountRaw, setAmountRaw] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    settings.defaultPaymentMethod
  );
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [startDate, setStartDate] = useState(() => getTodayDateString());
  const [endDate, setEndDate] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<RecurringRule | null>(null);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const typedCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const openCreate = () => {
    setMode("create");
    setEditingRule(null);
    setType("expense");
    setTitle("");
    setAmountRaw("");
    const firstExp = categories.find((c) => c.type === "expense");
    setCategoryId(firstExp?.id ?? "");
    setPaymentMethod(settings.defaultPaymentMethod);
    setFrequency("monthly");
    setStartDate(getTodayDateString());
    setEndDate("");
    setNotes("");
    setError(null);
  };

  const openEdit = (rule: RecurringRule) => {
    setMode("edit");
    setEditingRule(rule);
    setType(rule.type);
    setTitle(rule.title);
    setAmountRaw(paiseToInputString(rule.amountPaise));
    setCategoryId(rule.categoryId);
    setPaymentMethod(rule.paymentMethod);
    setFrequency(rule.frequency);
    setStartDate(rule.startDate);
    setEndDate(rule.endDate ?? "");
    setNotes(rule.notes);
    setError(null);
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setType(nextType);
    const firstOfType = categories.find((c) => c.type === nextType);
    if (firstOfType) setCategoryId(firstOfType.id);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = parseRupeesToPaise(amountRaw);
    if (!amountPaise) {
      setError("Enter a valid amount greater than ₹0.");
      return;
    }
    if (!title.trim()) {
      setError("Enter a title for this recurring transaction.");
      return;
    }
    if (!categoryId) {
      setError("Select a category.");
      return;
    }
    if (!isValidDateString(startDate)) {
      setError("Select a valid start date.");
      return;
    }
    if (endDate && (!isValidDateString(endDate) || endDate < startDate)) {
      setError("End date must be on or after the start date.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (mode === "create") {
        await addRecurringRule({
          type,
          title,
          amountPaise,
          categoryId,
          paymentMethod,
          notes,
          frequency,
          startDate,
          endDate: endDate || undefined,
          isActive: true,
        });
        showToast(`Recurring "${title.trim()}" created`, "success");
      } else if (editingRule) {
        await updateRecurringRule(editingRule.id, {
          type,
          title,
          amountPaise,
          categoryId,
          paymentMethod,
          notes,
          frequency,
          startDate,
          endDate: endDate || "",
        });
        showToast(`Recurring "${title.trim()}" updated`, "success");
      }
      setMode("list");
      setEditingRule(null);
    } catch {
      setError("Could not save recurring rule.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (rule: RecurringRule) => {
    await updateRecurringRule(rule.id, { isActive: !rule.isActive });
    showToast(
      rule.isActive ? `Paused "${rule.title}"` : `Resumed "${rule.title}"`,
      "neutral"
    );
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      await deleteRecurringRule(deleteTarget.id);
      showToast(`Removed recurring "${deleteTarget.title}"`, "neutral");
      setDeleteTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const todayStr = getTodayDateString();

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => {
          setMode("list");
          onClose();
        }}
        title={
          mode === "list"
            ? "Recurring transactions"
            : mode === "create"
            ? "New recurring transaction"
            : "Edit recurring transaction"
        }
        subtitle="Scheduled items stay separate until you confirm and record them"
        footer={
          mode === "list" ? (
            <button
              type="button"
              onClick={openCreate}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-md transition-apple hover:opacity-90 active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              Add recurring transaction
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMode("list")}
                className="flex h-12 items-center justify-center rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-4 text-[var(--text-primary)] button-sm"
              >
                Back
              </button>
              <button
                type="submit"
                form="recurring-form"
                disabled={saving}
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 text-[var(--accent-ink)] button-md transition-apple hover:opacity-90 active:scale-[0.98] disabled:opacity-50"
              >
                <Check className="h-4 w-4" strokeWidth={2.2} />
                {saving ? "Saving..." : "Save recurring rule"}
              </button>
            </div>
          )
        }
      >
        {mode === "list" ? (
          <div className="space-y-3 pt-1">
            {recurring.length === 0 ? (
              <div className="surface-well flex flex-col items-center rounded-2xl px-6 py-8 text-center">
                <CalendarClock
                  className="mb-3 h-7 w-7 text-[var(--text-tertiary)]"
                  strokeWidth={1.75}
                />
                <p className="title-4 text-[var(--text-primary)] mb-1">
                  No recurring transactions
                </p>
                <p className="caption-2 text-[var(--text-secondary)]">
                  Set up monthly rent, subscriptions, weekly bills, or salary schedules.
                </p>
              </div>
            ) : (
              recurring.map((rule) => {
                const cat = categoryMap.get(rule.categoryId);
                const nextDate = getNextOccurrenceDate(rule, todayStr);
                return (
                  <div
                    key={rule.id}
                    className="surface-well rounded-2xl p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryBadge category={cat} size="md" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="body-4 truncate text-[var(--text-primary)]">
                              {rule.title}
                            </p>
                            {!rule.isActive && (
                              <span className="rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-0.5 caption-5 text-[var(--text-tertiary)]">
                                Paused
                              </span>
                            )}
                          </div>
                          <p className="caption-5 text-[var(--text-secondary)] capitalize">
                            {rule.frequency} · {cat?.name ?? "Other"} · Starts{" "}
                            {formatShortDate(rule.startDate)}
                            {rule.endDate
                              ? ` · Ends ${formatShortDate(rule.endDate)}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <p
                        className={`body-4 shrink-0 tabular-nums-money ${
                          rule.type === "income"
                            ? "text-[var(--semantic-income)]"
                            : "text-[var(--text-primary)]"
                        }`}
                      >
                        {rule.type === "income"
                          ? formatINR(rule.amountPaise, { signed: true })
                          : `-${formatINR(rule.amountPaise)}`}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]">
                      <span className="caption-5 text-[var(--text-tertiary)]">
                        {nextDate
                          ? `Next scheduled: ${formatShortDate(nextDate)}`
                          : rule.isActive
                          ? "Schedule completed"
                          : "Paused"}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(rule)}
                          aria-label={rule.isActive ? "Pause rule" : "Resume rule"}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                        >
                          {rule.isActive ? (
                            <Pause className="h-3.5 w-3.5" strokeWidth={2} />
                          ) : (
                            <Play className="h-3.5 w-3.5" strokeWidth={2} />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(rule)}
                          aria-label={`Edit ${rule.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                        >
                          <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(rule)}
                          aria-label={`Delete ${rule.title}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-apple hover:bg-[var(--semantic-expense-bg)] hover:text-[var(--semantic-expense)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <form id="recurring-form" onSubmit={handleSave} className="w-full max-w-full overflow-x-hidden space-y-4 pt-1">
            {/* Expense vs Income */}
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-1">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => handleTypeSwitch(t)}
                  className={`min-h-10 rounded-lg px-3 py-2 button-sm transition-apple ${
                    type === t
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {t === "expense" ? "Expense" : "Income"}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="rec-title"
                className="caption-3 block text-[var(--text-secondary)] mb-1.5"
              >
                Title
              </label>
              <input
                id="rec-title"
                type="text"
                maxLength={80}
                placeholder={
                  type === "expense"
                    ? "House rent, Streaming subscription"
                    : "Monthly salary"
                }
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setError(null);
                }}
                className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="rec-amount"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  Amount (₹)
                </label>
                <input
                  id="rec-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0"
                  value={amountRaw}
                  onChange={(e) => {
                    setAmountRaw(e.target.value.replace(/[^0-9.,]/g, ""));
                    setError(null);
                  }}
                  className="body-2 tabular-nums-money w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="rec-frequency"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  Frequency
                </label>
                <select
                  id="rec-frequency"
                  value={frequency}
                  onChange={(e) =>
                    setFrequency(e.target.value as RecurringFrequency)
                  }
                  className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  {RECURRING_FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="rec-category"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  Category
                </label>
                <select
                  id="rec-category"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  {typedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="rec-payment"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  Payment method
                </label>
                <select
                  id="rec-payment"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="body-2 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm.value} value={pm.value}>
                      {pm.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="rec-start"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  Start date
                </label>
                <input
                  id="rec-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="body-3 block w-full min-w-0 max-w-full min-h-12 appearance-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="rec-end"
                  className="caption-3 block text-[var(--text-secondary)] mb-1.5"
                >
                  End date (optional)
                </label>
                <input
                  id="rec-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="body-3 block w-full min-w-0 max-w-full min-h-12 appearance-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="rec-notes"
                className="caption-3 block text-[var(--text-secondary)] mb-1.5"
              >
                Notes (optional)
              </label>
              <input
                id="rec-notes"
                type="text"
                maxLength={160}
                placeholder="Account details or reminder note"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="body-3 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
              />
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
        )}
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete recurring rule"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.title}"? Transactions you already recorded from it will remain in your history.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        busy={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
