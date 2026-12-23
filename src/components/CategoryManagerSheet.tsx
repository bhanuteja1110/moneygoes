"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import type {
  Category,
  CategoryColorKey,
  CategoryIconKey,
  TransactionType,
} from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CategoryBadge, CategoryIconGlyph } from "@/components/CategoryIcon";
import {
  AVAILABLE_CATEGORY_ICONS,
  CATEGORY_COLORS,
  DEFAULT_EXPENSE_OTHER_ID,
  DEFAULT_INCOME_OTHER_ID,
} from "@/lib/constants";

interface CategoryManagerSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CategoryManagerSheet({
  open,
  onClose,
}: CategoryManagerSheetProps) {
  const {
    categories,
    transactions,
    recurring,
    addCategory,
    updateCategory,
    deleteCategory,
    showToast,
  } = useFinance();

  const [activeType, setActiveType] = useState<TransactionType>("expense");
  const [editorMode, setEditorMode] = useState<"closed" | "create" | "edit">(
    "closed"
  );
  const [editingTarget, setEditingTarget] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState<CategoryIconKey>("tag");
  const [color, setColor] = useState<CategoryColorKey>("blue");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const editorRef = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    if (editorMode !== "closed") {
      editorRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [editorMode, editingTarget]);

  const visibleCategories = useMemo(
    () => categories.filter((c) => c.type === activeType),
    [categories, activeType]
  );

  const usageCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + 1);
    }
    return map;
  }, [transactions]);

  const openCreate = () => {
    setEditorMode("create");
    setEditingTarget(null);
    setName("");
    setIcon("tag");
    setColor("blue");
    setError(null);
  };

  const openEdit = (cat: Category) => {
    setEditorMode("edit");
    setEditingTarget(cat);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a category name.");
      return;
    }

    const duplicate = visibleCategories.some(
      (c) =>
        c.name.toLowerCase() === trimmed.toLowerCase() &&
        c.id !== editingTarget?.id
    );
    if (duplicate) {
      setError("Another category in this group already has that name.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      if (editorMode === "create") {
        await addCategory({ name: trimmed, type: activeType, icon, color });
        showToast(`Category "${trimmed}" added`, "success");
      } else if (editingTarget) {
        await updateCategory(editingTarget.id, { name: trimmed, icon, color });
        showToast(`Category "${trimmed}" updated`, "success");
      }
      setEditorMode("closed");
      setEditingTarget(null);
    } catch {
      setError("Could not save category.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await deleteCategory(deleteTarget.id);
      const movedText =
        res.reassignedTransactions > 0
          ? ` (${res.reassignedTransactions} moved to Other)`
          : "";
      showToast(`Deleted "${deleteTarget.name}"${movedText}`, "neutral");
      setDeleteTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete category",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  const deleteWarningText = useMemo(() => {
    if (!deleteTarget) return "";
    const txCount = usageCountMap.get(deleteTarget.id) ?? 0;
    const recCount = recurring.filter((r) => r.categoryId === deleteTarget.id).length;
    if (txCount === 0 && recCount === 0) {
      return `Delete "${deleteTarget.name}"? This cannot be undone.`;
    }
    return `Delete "${deleteTarget.name}"? ${txCount} transaction(s) and ${recCount} recurring rule(s) using it will be safely moved to Other.`;
  }, [deleteTarget, usageCountMap, recurring]);

  return (
    <>
      <BottomSheet
        open={open}
        onClose={() => {
          setEditorMode("closed");
          onClose();
        }}
        title="Manage categories"
        subtitle="Create, rename, or delete custom categories"
      >
        <div className="space-y-4 pt-1">
          {/* Expense vs Income Tabs */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-1">
              {(["expense", "income"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setActiveType(t);
                    setEditorMode("closed");
                  }}
                  className={`rounded-lg px-3 py-1.5 caption-3 transition-apple ${
                    activeType === t
                      ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {t === "expense" ? "Expenses" : "Income"}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.97]"
            >
              <Plus className="h-4 w-4" strokeWidth={2.2} />
              New
            </button>
          </div>

          {/* Inline Create / Edit Form */}
          {editorMode !== "closed" && (
            <form
              ref={editorRef}
              onSubmit={handleSave}
              className="surface-well rounded-2xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="title-4 text-[var(--text-primary)]">
                  {editorMode === "create"
                    ? `New ${activeType} category`
                    : `Rename "${editingTarget?.name}"`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditorMode("closed")}
                  className="caption-4 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancel
                </button>
              </div>

              <input
                type="text"
                maxLength={32}
                placeholder="Category name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                className="body-2 w-full min-h-10 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
              />

              <div>
                <p className="caption-4 text-[var(--text-secondary)] mb-1.5">
                  Icon
                </p>
                <div className="grid grid-cols-6 min-[375px]:grid-cols-7 gap-1.5">
                  {AVAILABLE_CATEGORY_ICONS.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setIcon(ic)}
                      aria-label={`Select icon ${ic}`}
                      className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-apple ${
                        icon === ic
                          ? "border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-ink)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <CategoryIconGlyph icon={ic} className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="caption-4 text-[var(--text-secondary)] mb-1.5">
                  Color
                </p>
                <div className="flex flex-wrap gap-2">
                  {CATEGORY_COLORS.map((col) => (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => setColor(col.key)}
                      aria-label={`Color ${col.label}`}
                      className={`h-7 w-7 rounded-full ${col.dotClass} transition-apple ${
                        color === col.key
                          ? "ring-2 ring-offset-2 ring-[var(--text-primary)] ring-offset-[var(--bg-surface-secondary)]"
                          : "opacity-75 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <p className="caption-4 text-[var(--semantic-expense)]">{error}</p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.98]"
              >
                <Check className="h-4 w-4" strokeWidth={2.2} />
                {editorMode === "create" ? "Create category" : "Save changes"}
              </button>
            </form>
          )}

          {/* Category List */}
          <div className="divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2">
            {visibleCategories.map((cat) => {
              const count = usageCountMap.get(cat.id) ?? 0;
              const isProtectedOther =
                cat.id === DEFAULT_EXPENSE_OTHER_ID ||
                cat.id === DEFAULT_INCOME_OTHER_ID;
              const canDelete = !cat.isDefault && !isProtectedOther;

              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 py-2.5 px-1"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryBadge category={cat} size="sm" />
                    <div className="min-w-0">
                      <p className="body-4 truncate text-[var(--text-primary)]">
                        {cat.name}
                      </p>
                      <p className="caption-5 text-[var(--text-tertiary)]">
                        {cat.isDefault ? "Default" : "Custom"} · {count}{" "}
                        {count === 1 ? "entry" : "entries"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {!isProtectedOther && (
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        aria-label={`Edit ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface-secondary)] hover:text-[var(--text-primary)]"
                      >
                        <Pencil className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        aria-label={`Delete ${cat.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-tertiary)] transition-apple hover:bg-[var(--semantic-expense-bg)] hover:text-[var(--semantic-expense)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={2} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </BottomSheet>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete category"
        description={deleteWarningText}
        confirmLabel="Delete"
        destructive
        busy={saving}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
