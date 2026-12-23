"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Plus, Trash2 } from "lucide-react";
import type {
  CategoryColorKey,
  CategoryIconKey,
  PaymentMethod,
  Transaction,
  TransactionType,
} from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CategoryIconGlyph } from "@/components/CategoryIcon";
import {
  AVAILABLE_CATEGORY_ICONS,
  CATEGORY_COLORS,
  getCategoryColor,
  PAYMENT_METHODS,
} from "@/lib/constants";
import {
  formatINR,
  paiseToInputString,
  parseRupeesToPaise,
} from "@/lib/currency";
import { addDays, getTodayDateString, isValidDateString } from "@/lib/date";

interface TransactionSheetProps {
  open: boolean;
  onClose: () => void;
  editingTransaction: Transaction | null;
  defaultType?: TransactionType;
}

export function TransactionSheet({
  open,
  onClose,
  editingTransaction,
  defaultType = "expense",
}: TransactionSheetProps) {
  const {
    categories,
    settings,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    addCategory,
    showToast,
  } = useFinance();

  const amountInputRef = useRef<HTMLInputElement | null>(null);

  const [type, setType] = useState<TransactionType>(defaultType);
  const [amountRaw, setAmountRaw] = useState("");
  const [title, setTitle] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(() => getTodayDateString());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    settings.defaultPaymentMethod
  );
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Confirm delete dialog
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  // Quick custom category creator inside the sheet
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatIcon, setNewCatIcon] = useState<CategoryIconKey>("tag");
  const [newCatColor, setNewCatColor] = useState<CategoryColorKey>("blue");
  const [newCatError, setNewCatError] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  // Initialize form whenever sheet opens or switches editing target
  useEffect(() => {
    if (!open) return;
    setError(null);
    setCreatingCategory(false);
    setNewCatName("");
    setNewCatError(null);
    setConfirmDeleteOpen(false);

    if (editingTransaction) {
      setType(editingTransaction.type);
      setAmountRaw(paiseToInputString(editingTransaction.amountPaise));
      setTitle(editingTransaction.title);
      setCategoryId(editingTransaction.categoryId);
      setDate(editingTransaction.date);
      setPaymentMethod(editingTransaction.paymentMethod);
      setNotes(editingTransaction.notes);
    } else {
      const initialType = defaultType;
      setType(initialType);
      setAmountRaw("");
      setTitle("");
      const firstCat = categories.find((c) => c.type === initialType);
      setCategoryId(firstCat?.id ?? "");
      setDate(getTodayDateString());
      setPaymentMethod(settings.defaultPaymentMethod);
      setNotes("");

      // Focus amount immediately for sub-10-second entry
      const timer = setTimeout(() => {
        amountInputRef.current?.focus();
      }, 120);
      return () => clearTimeout(timer);
    }
  }, [open, editingTransaction, defaultType, categories, settings.defaultPaymentMethod]);

  // Ensure category stays matched when toggling Expense <-> Income
  useEffect(() => {
    if (!open) return;
    const existsInType = filteredCategories.some((c) => c.id === categoryId);
    if (!existsInType && filteredCategories.length > 0) {
      setCategoryId(filteredCategories[0].id);
    }
  }, [open, filteredCategories, categoryId]);

  const parsedPreviewPaise = useMemo(
    () => parseRupeesToPaise(amountRaw),
    [amountRaw]
  );

  const todayStr = getTodayDateString();
  const yesterdayStr = addDays(todayStr, -1);

  const handleAmountChange = (val: string) => {
    // Allow digits, commas, and a single decimal point with up to 2 fractional digits
    const sanitized = val.replace(/[^0-9.,]/g, "");
    const parts = sanitized.split(".");
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return;
    setAmountRaw(sanitized);
    if (error) setError(null);
  };

  const handleCreateQuickCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      setNewCatError("Enter a category name.");
      return;
    }
    const duplicate = filteredCategories.some(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (duplicate) {
      setNewCatError("A category with that name already exists.");
      return;
    }
    try {
      const created = await addCategory({
        name: trimmed,
        type,
        icon: newCatIcon,
        color: newCatColor,
      });
      setCategoryId(created.id);
      setCreatingCategory(false);
      setNewCatName("");
      setNewCatError(null);
      showToast(`Category "${created.name}" created`, "success");
    } catch {
      setNewCatError("Could not save category. Try again.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountPaise = parseRupeesToPaise(amountRaw);
    if (!amountPaise) {
      setError("Enter a valid amount greater than ₹0.");
      amountInputRef.current?.focus();
      return;
    }

    const selectedCat = filteredCategories.find((c) => c.id === categoryId);
    const resolvedTitle = title.trim() || selectedCat?.name || (type === "expense" ? "Expense" : "Income");

    if (!categoryId || !selectedCat) {
      setError("Select a category.");
      return;
    }

    if (!isValidDateString(date)) {
      setError("Select a valid date.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editingTransaction) {
        await updateTransaction(editingTransaction.id, {
          type,
          amountPaise,
          title: resolvedTitle,
          categoryId,
          date,
          paymentMethod,
          notes,
        });
        showToast("Transaction updated", "success");
      } else {
        await addTransaction({
          type,
          amountPaise,
          title: resolvedTitle,
          categoryId,
          date,
          paymentMethod,
          notes,
        });
        showToast(
          `${type === "income" ? "Income" : "Expense"} of ${formatINR(amountPaise)} saved`,
          "success"
        );
      }
      onClose();
    } catch {
      setError("Could not save transaction. Check device storage and try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!editingTransaction) return;
    setSaving(true);
    try {
      await deleteTransaction(editingTransaction.id);
      setConfirmDeleteOpen(false);
      onClose();
      showToast("Transaction deleted", "neutral");
    } catch {
      setError("Could not delete transaction.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={editingTransaction ? "Edit transaction" : "Add transaction"}
        subtitle={
          editingTransaction
            ? "Update details or remove this entry"
            : "Record an expense or income in seconds"
        }
        footer={
          <div className="flex items-center gap-3">
            {editingTransaction && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete transaction"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)] transition-apple hover:opacity-85 active:scale-[0.96] focus-visible:ring-2"
              >
                <Trash2 className="h-5 w-5" strokeWidth={1.85} />
              </button>
            )}
            <button
              type="submit"
              form="transaction-form"
              disabled={saving}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-md transition-apple hover:opacity-90 active:scale-[0.98] disabled:opacity-50 focus-visible:ring-2"
            >
              <Check className="h-4 w-4" strokeWidth={2.2} />
              {saving
                ? "Saving..."
                : editingTransaction
                ? "Save changes"
                : type === "income"
                ? "Save income"
                : "Save expense"}
            </button>
          </div>
        }
      >
        <form
          id="transaction-form"
          onSubmit={handleSubmit}
          className="w-full max-w-full overflow-x-hidden space-y-4 pt-1"
          noValidate
        >
          {/* Segmented Type Toggle */}
          <div
            role="radiogroup"
            aria-label="Transaction type"
            className="grid grid-cols-2 gap-1 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={type === "expense"}
              onClick={() => setType("expense")}
              className={`min-h-10 rounded-lg px-3 py-2 button-sm transition-apple ${
                type === "expense"
                  ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={type === "income"}
              onClick={() => setType("income")}
              className={`min-h-10 rounded-lg px-3 py-2 button-sm transition-apple ${
                type === "income"
                  ? "bg-[var(--bg-surface)] text-[var(--semantic-income)] shadow-xs border border-[var(--border-subtle)]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              Income
            </button>
          </div>

          {/* Primary Hero Amount Input */}
          <div className="rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-4">
            <label
              htmlFor="tx-amount"
              className="caption-3 block text-[var(--text-secondary)] mb-2"
            >
              Amount (INR)
            </label>
            <div className="flex min-w-0 items-baseline gap-2">
              <span
                className={`heading-3 shrink-0 select-none ${
                  type === "income"
                    ? "text-[var(--semantic-income)]"
                    : "text-[var(--text-primary)]"
                }`}
              >
                ₹
              </span>
              <input
                ref={amountInputRef}
                id="tx-amount"
                name="amount"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="0"
                value={amountRaw}
                onChange={(e) => handleAmountChange(e.target.value)}
                className="heading-3 tabular-nums-money min-w-0 flex-1 w-full bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <span className="caption-5 min-w-0 truncate text-[var(--text-tertiary)] tabular-nums-money">
                {parsedPreviewPaise
                  ? formatINR(parsedPreviewPaise)
                  : "Amount in rupees"}
              </span>
              {!editingTransaction && (
                <div className="flex shrink-0 items-center gap-1.5">
                  {[100, 500, 1000].map((quick) => (
                    <button
                      key={quick}
                      type="button"
                      onClick={() => {
                        const current = parseRupeesToPaise(amountRaw) ?? 0;
                        const next = current + quick * 100;
                        setAmountRaw(paiseToInputString(next));
                        setError(null);
                      }}
                      className="rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-2 py-1 caption-4 text-[var(--text-secondary)] transition-apple hover:text-[var(--text-primary)] active:scale-[0.96]"
                    >
                      +₹{quick}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl bg-[var(--semantic-expense-bg)] px-3 py-2 caption-1 text-[var(--semantic-expense)]"
            >
              {error}
            </p>
          )}

          {/* Title */}
          <div>
            <label
              htmlFor="tx-title"
              className="caption-3 block text-[var(--text-secondary)] mb-1.5"
            >
              Title
            </label>
            <input
              id="tx-title"
              name="title"
              type="text"
              maxLength={80}
              placeholder={
                type === "expense"
                  ? "Coffee, Metro recharge, Dinner"
                  : "Monthly salary, Client invoice"
              }
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="body-3 w-full min-h-12 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-apple focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>

          {/* Category Picker */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="caption-3 text-[var(--text-secondary)]">
                Category
              </span>
              <button
                type="button"
                onClick={() => {
                  setCreatingCategory((v) => !v);
                  setNewCatError(null);
                }}
                className="inline-flex items-center gap-1 caption-3 text-[var(--accent-blue)] transition-apple hover:opacity-80"
              >
                <Plus className="h-3.5 w-3.5" strokeWidth={2.2} />
                {creatingCategory ? "Cancel" : "New category"}
              </button>
            </div>

            {creatingCategory && (
              <div className="mb-3 rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-3 space-y-3">
                <input
                  type="text"
                  maxLength={32}
                  placeholder="Custom category name"
                  value={newCatName}
                  onChange={(e) => {
                    setNewCatName(e.target.value);
                    setNewCatError(null);
                  }}
                  className="body-3 w-full min-h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
                />
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_CATEGORY_ICONS.slice(0, 12).map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setNewCatIcon(ic)}
                      aria-label={`Icon ${ic}`}
                      className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-apple ${
                        newCatIcon === ic
                          ? "bg-[var(--accent-primary)] text-[var(--accent-ink)] border-[var(--accent-primary)]"
                          : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-subtle)]"
                      }`}
                    >
                      <CategoryIconGlyph icon={ic} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {CATEGORY_COLORS.slice(0, 8).map((col) => (
                      <button
                        key={col.key}
                        type="button"
                        onClick={() => setNewCatColor(col.key)}
                        aria-label={`Color ${col.label}`}
                        className={`h-6 w-6 rounded-full ${col.dotClass} transition-apple ${
                          newCatColor === col.key
                            ? "ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface-secondary)]"
                            : "opacity-75 hover:opacity-100"
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateQuickCategory}
                    className="rounded-lg bg-[var(--accent-primary)] px-3 py-1.5 text-[var(--accent-ink)] button-xsm transition-apple active:scale-[0.97]"
                  >
                    Create
                  </button>
                </div>
                {newCatError && (
                  <p className="caption-4 text-[var(--semantic-expense)]">
                    {newCatError}
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {filteredCategories.map((cat) => {
                const selected = cat.id === categoryId;
                const colorToken = getCategoryColor(cat.color);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryId(cat.id)}
                    className={`flex min-w-0 w-full items-center gap-2 overflow-hidden rounded-xl border px-2.5 py-2 text-left transition-apple active:scale-[0.98] ${
                      selected
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        selected
                          ? "bg-white/15 dark:bg-black/15 text-[var(--accent-ink)]"
                          : `${colorToken.bgClass} ${colorToken.textClass}`
                      }`}
                    >
                      <CategoryIconGlyph icon={cat.icon} className="h-3.5 w-3.5" />
                    </span>
                    <span className="caption-3 truncate">{cat.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Payment Method */}
          <div>
            <span className="caption-3 block text-[var(--text-secondary)] mb-2">
              Payment method
            </span>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm.value;
                return (
                  <button
                    key={pm.value}
                    type="button"
                    onClick={() => setPaymentMethod(pm.value)}
                    className={`min-h-10 rounded-xl border px-3 py-2 caption-3 transition-apple active:scale-[0.98] ${
                      active
                        ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                        : "border-[var(--border-subtle)] bg-[var(--bg-surface-secondary)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]"
                    }`}
                  >
                    {pm.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="tx-date"
                className="caption-3 text-[var(--text-secondary)]"
              >
                Date
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDate(todayStr)}
                  className={`rounded-lg px-2 py-1 caption-4 transition-apple ${
                    date === todayStr
                      ? "bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                      : "bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setDate(yesterdayStr)}
                  className={`rounded-lg px-2 py-1 caption-4 transition-apple ${
                    date === yesterdayStr
                      ? "bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                      : "bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)]"
                  }`}
                >
                  Yesterday
                </button>
              </div>
            </div>
            <input
              id="tx-date"
              name="date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="body-2 block min-w-0 max-w-full w-full min-h-12 appearance-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] transition-apple focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>

          {/* Optional Notes */}
          <div>
            <label
              htmlFor="tx-notes"
              className="caption-3 block text-[var(--text-secondary)] mb-1.5"
            >
              Notes (optional)
            </label>
            <textarea
              id="tx-notes"
              name="notes"
              rows={2}
              maxLength={240}
              placeholder="Add any extra context"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="body-3 w-full resize-none rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-apple focus:border-[var(--border-strong)] focus:bg-[var(--bg-surface)] focus:outline-none"
            />
          </div>
        </form>
      </BottomSheet>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete transaction"
        description={
          editingTransaction
            ? `Remove "${editingTransaction.title}" (${formatINR(editingTransaction.amountPaise)})? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete"
        destructive
        busy={saving}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </>
  );
}
