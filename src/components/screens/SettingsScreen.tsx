"use client";

import React, { useRef, useState } from "react";
import {
  CalendarClock,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FolderCog,
  Monitor,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import type { PaymentMethod, ThemeMode } from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  createBackupPayload,
  transactionsToCSV,
  validateBackupJSON,
  type BackupValidationSuccess,
} from "@/lib/backup";
import { PAYMENT_METHODS } from "@/lib/constants";
import { formatINR } from "@/lib/currency";
import { getTodayDateString } from "@/lib/date";

interface SettingsScreenProps {
  onOpenCategories: () => void;
  onOpenRecurring: () => void;
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function SettingsScreen({
  onOpenCategories,
  onOpenRecurring,
}: SettingsScreenProps) {
  const {
    transactions,
    categories,
    budgets,
    recurring,
    settings,
    isOnline,
    updateSettings,
    importBackup,
    clearAllData,
    showToast,
  } = useFinance();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [nameInput, setNameInput] = useState(settings.userName);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [pendingImport, setPendingImport] =
    useState<BackupValidationSuccess | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  const activeRecurringCount = recurring.filter((r) => r.isActive).length;

  const handleThemeChange = async (theme: ThemeMode) => {
    await updateSettings({ theme });
  };

  const handleSaveName = async () => {
    const trimmed = nameInput.trim();
    if (trimmed === settings.userName) return;
    await updateSettings({ userName: trimmed });
    showToast("Greeting updated", "success");
  };

  const handleExportJSON = () => {
    const payload = createBackupPayload({
      transactions,
      categories,
      budgets,
      recurring,
      settings,
    });
    const filename = `moneygoes-backup-${getTodayDateString()}.json`;
    downloadFile(
      JSON.stringify(payload, null, 2),
      filename,
      "application/json"
    );
    showToast(`Exported ${filename}`, "success");
  };

  const handleExportCSV = () => {
    const csv = transactionsToCSV(transactions, categories);
    const filename = `moneygoes-transactions-${getTodayDateString()}.csv`;
    downloadFile(csv, filename, "text/csv;charset=utf-8");
    showToast(`Exported ${transactions.length} transactions to CSV`, "success");
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setImportErrors(null);
    try {
      const text = await file.text();
      const result = validateBackupJSON(text);
      if (!result.valid) {
        setImportErrors(result.errors);
        return;
      }
      setPendingImport(result);
    } catch {
      setImportErrors(["Could not read the selected file."]);
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    setBusyAction(true);
    try {
      await importBackup(pendingImport.payload);
      setNameInput(pendingImport.payload.data.settings.userName);
      setPendingImport(null);
      showToast(
        `Restored ${pendingImport.summary.transactionCount} transactions`,
        "success"
      );
    } catch {
      setImportErrors(["Failed to restore backup into local storage."]);
      setPendingImport(null);
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmClearAll = async () => {
    setBusyAction(true);
    try {
      await clearAllData();
      setNameInput("");
      setConfirmClearOpen(false);
      showToast("All data cleared from this device", "neutral");
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="heading-5 text-[var(--text-primary)]">Settings</h1>
        <p className="caption-2 text-[var(--text-secondary)]">
          Appearance, organization, and private local backups
        </p>
      </header>

      {/* Appearance */}
      <section aria-label="Appearance" className="surface-card rounded-3xl p-4 min-[390px]:p-5 space-y-4">
        <div>
          <h2 className="title-3 text-[var(--text-primary)]">Appearance</h2>
          <p className="caption-5 text-[var(--text-secondary)]">
            Choose Light, Dark, or follow your iPhone system theme
          </p>
        </div>

        <div
          role="radiogroup"
          aria-label="Theme preference"
          className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] p-1"
        >
          {(
            [
              { id: "light", label: "Light", Icon: Sun },
              { id: "dark", label: "Dark", Icon: Moon },
              { id: "system", label: "System", Icon: Monitor },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = settings.theme === id;
            return (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => handleThemeChange(id)}
                className={`flex min-h-10 min-w-0 items-center justify-center gap-1 min-[360px]:gap-1.5 rounded-lg px-1.5 min-[360px]:px-2 py-2 caption-3 transition-apple ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs border border-[var(--border-subtle)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Personalization */}
      <section aria-label="Personalization" className="surface-card rounded-3xl p-4 min-[390px]:p-5 space-y-4">
        <h2 className="title-3 text-[var(--text-primary)]">Personalization</h2>

        <div>
          <label
            htmlFor="settings-name"
            className="caption-3 block text-[var(--text-secondary)] mb-1.5"
          >
            Display name (optional)
          </label>
          <div className="flex items-center gap-2">
            <input
              id="settings-name"
              type="text"
              maxLength={40}
              placeholder="Your first name for greetings"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleSaveName}
              className="body-3 flex-1 min-h-10 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none"
            />
            {nameInput.trim() !== settings.userName && (
              <button
                type="button"
                onClick={handleSaveName}
                className="min-h-10 rounded-xl bg-[var(--accent-primary)] px-3 py-2 text-[var(--accent-ink)] button-sm transition-apple active:scale-[0.97]"
              >
                Save
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-default-payment"
              className="caption-3 block text-[var(--text-secondary)] mb-1.5"
            >
              Default payment method
            </label>
            <select
              id="settings-default-payment"
              value={settings.defaultPaymentMethod}
              onChange={async (e) => {
                await updateSettings({
                  defaultPaymentMethod: e.target.value as PaymentMethod,
                });
                showToast("Default payment method updated", "success");
              }}
              className="body-3 w-full min-h-10 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] focus:outline-none"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.value} value={pm.value}>
                  {pm.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="caption-3 block text-[var(--text-secondary)] mb-1.5">
              Currency
            </span>
            <div className="surface-well flex min-h-10 items-center justify-between rounded-xl px-3 py-2">
              <span className="body-4 text-[var(--text-primary)]">
                INR (₹)
              </span>
              <span className="caption-4 tabular-nums-money text-[var(--text-tertiary)]">
                {formatINR(12500000)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Organization: Categories & Recurring */}
      <section aria-label="Organization" className="surface-card rounded-3xl p-2 divide-y divide-[var(--border-subtle)]">
        <button
          type="button"
          onClick={onOpenCategories}
          className="flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl p-3 min-[390px]:p-3.5 text-left transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
              <FolderCog className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="body-4 truncate text-[var(--text-primary)]">
                Manage categories
              </p>
              <p className="caption-5 truncate text-[var(--text-secondary)]">
                {categories.length} categories configured
              </p>
            </div>
          </div>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]"
            strokeWidth={2}
          />
        </button>

        <button
          type="button"
          onClick={onOpenRecurring}
          className="flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl p-3 min-[390px]:p-3.5 text-left transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.99]"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)]">
              <CalendarClock className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <p className="body-4 truncate text-[var(--text-primary)]">
                Manage recurring transactions
              </p>
              <p className="caption-5 truncate text-[var(--text-secondary)]">
                {activeRecurringCount} active{" "}
                {activeRecurringCount === 1 ? "schedule" : "schedules"}
              </p>
            </div>
          </div>
          <ChevronRight
            className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]"
            strokeWidth={2}
          />
        </button>
      </section>

      {/* Data, Privacy & Backups */}
      <section aria-label="Data and backup" className="surface-card rounded-3xl p-4 min-[390px]:p-5 space-y-4">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--semantic-income-bg)] text-[var(--semantic-income)]">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.85} />
          </span>
          <div className="min-w-0">
            <h2 className="title-3 text-[var(--text-primary)]">
              Local storage and backup
            </h2>
            <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
              All {transactions.length} transactions and {budgets.length} budgets stay on your device in IndexedDB.{" "}
              {isOnline ? "Ready for offline use." : "Currently running offline."}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleExportJSON}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] button-sm transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            <Download className="h-4 w-4" strokeWidth={1.85} />
            Export JSON backup
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] button-sm transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            <FileSpreadsheet className="h-4 w-4" strokeWidth={1.85} />
            Export CSV history
          </button>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => {
              setImportErrors(null);
              fileInputRef.current?.click();
            }}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] button-sm transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.98]"
          >
            <Upload className="h-4 w-4" strokeWidth={1.85} />
            Import JSON backup
          </button>

          {importErrors && importErrors.length > 0 && (
            <div
              role="alert"
              className="mt-3 rounded-2xl bg-[var(--semantic-expense-bg)] p-3.5 text-[var(--semantic-expense)]"
            >
              <p className="caption-3 mb-1">Import validation failed</p>
              <ul className="list-disc pl-4 space-y-0.5 caption-4">
                {importErrors.map((err, idx) => (
                  <li key={idx}>{err}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => setConfirmClearOpen(true)}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--semantic-expense-bg)] px-3 py-2 text-[var(--semantic-expense)] button-sm transition-apple hover:opacity-85 active:scale-[0.98]"
          >
            <Trash2 className="h-4 w-4" strokeWidth={1.85} />
            Clear all data
          </button>
        </div>
      </section>

      {/* Import Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(pendingImport)}
        title="Replace existing data?"
        description={
          pendingImport
            ? `This validated backup contains ${pendingImport.summary.transactionCount} transactions, ${pendingImport.summary.categoryCount} categories, ${pendingImport.summary.budgetCount} budgets, and ${pendingImport.summary.recurringCount} recurring rules. Importing will replace your current records on this device.`
            : ""
        }
        confirmLabel="Replace and import"
        destructive
        busy={busyAction}
        onConfirm={handleConfirmImport}
        onCancel={() => setPendingImport(null)}
      />

      {/* Clear All Data Confirmation Dialog */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear all local data?"
        description={`This permanently removes ${transactions.length} transactions, ${budgets.length} budgets, ${recurring.length} recurring rules, and custom categories from this device. Export a JSON backup first if you want a copy.`}
        confirmLabel="Clear all data"
        destructive
        busy={busyAction}
        onConfirm={handleConfirmClearAll}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
