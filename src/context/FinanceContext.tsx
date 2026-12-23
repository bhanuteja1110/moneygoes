"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AppSettings,
  BackupPayloadV1,
  Budget,
  BudgetScope,
  Category,
  CategoryColorKey,
  CategoryIconKey,
  PaymentMethod,
  RecurringFrequency,
  RecurringRule,
  ScheduledOccurrence,
  ThemeMode,
  Transaction,
  TransactionType,
} from "@/types/finance";
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from "@/lib/constants";
import {
  clearAllUserData,
  loadAllData,
  putBudget,
  putCategory,
  putRecurringRule,
  putSettings,
  putTransaction,
  removeBudget,
  removeCategoryAndReassign,
  removeRecurringRule,
  removeTransaction,
  replaceAllDataFromBackup,
} from "@/lib/db";
import { createId } from "@/lib/id";
import { getCurrentMonthKey } from "@/lib/date";

export interface TransactionInput {
  type: TransactionType;
  amountPaise: number;
  title: string;
  categoryId: string;
  date: string;
  paymentMethod: PaymentMethod;
  notes: string;
  recurringRuleId?: string;
  recurringOccurrenceDate?: string;
}

export interface CategoryInput {
  name: string;
  type: TransactionType;
  icon: CategoryIconKey;
  color: CategoryColorKey;
}

export interface BudgetInput {
  scope: BudgetScope;
  categoryId?: string;
  amountPaise: number;
  startMonth: string;
}

export interface RecurringInput {
  type: TransactionType;
  title: string;
  amountPaise: number;
  categoryId: string;
  paymentMethod: PaymentMethod;
  notes: string;
  frequency: RecurringFrequency;
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}

export interface ToastMessage {
  id: string;
  message: string;
  tone: "neutral" | "success" | "error";
}

interface FinanceContextValue {
  isLoading: boolean;
  isOnline: boolean;
  storageError: string | null;
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  recurring: RecurringRule[];
  settings: AppSettings;
  resolvedTheme: "light" | "dark";
  selectedMonth: string;
  setSelectedMonth: (monthKey: string) => void;
  toast: ToastMessage | null;
  showToast: (message: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: () => void;

  // CRUD actions
  addTransaction: (input: TransactionInput) => Promise<Transaction>;
  updateTransaction: (id: string, input: TransactionInput) => Promise<Transaction>;
  deleteTransaction: (id: string) => Promise<void>;

  addCategory: (input: CategoryInput) => Promise<Category>;
  updateCategory: (id: string, patch: Partial<CategoryInput>) => Promise<Category>;
  deleteCategory: (id: string) => Promise<{
    reassignedTransactions: number;
    reassignedRecurring: number;
  }>;

  upsertBudget: (input: BudgetInput) => Promise<Budget>;
  deleteBudget: (id: string) => Promise<void>;

  addRecurringRule: (input: RecurringInput) => Promise<RecurringRule>;
  updateRecurringRule: (
    id: string,
    patch: Partial<RecurringInput>
  ) => Promise<RecurringRule>;
  deleteRecurringRule: (id: string) => Promise<void>;
  recordScheduledOccurrence: (
    occurrence: ScheduledOccurrence
  ) => Promise<Transaction>;
  skipScheduledOccurrence: (ruleId: string, date: string) => Promise<void>;
  unskipScheduledOccurrence: (ruleId: string, date: string) => Promise<void>;

  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  importBackup: (payload: BackupPayloadV1) => Promise<void>;
  clearAllData: () => Promise<void>;
  reloadData: () => Promise<void>;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );
}

function sortCategories(list: Category[]): Category[] {
  return [...list].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)
  );
}

function applyThemeToDocument(theme: ThemeMode): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved: "light" | "dark" =
    theme === "system" ? (prefersDark ? "dark" : "light") : theme;

  const root = document.documentElement;
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  try {
    window.localStorage.setItem("moneygoes-theme", theme);
  } catch {
    // Ignore private browsing storage restrictions
  }

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", resolved === "dark" ? "#000000" : "#F5F5F7");
  }

  return resolved;
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [isLoading, setIsLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>(DEFAULT_CATEGORIES);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [recurring, setRecurring] = useState<RecurringRule[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    getCurrentMonthKey()
  );

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastMessage["tone"] = "neutral") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ id: createId("toast"), message, tone });
      toastTimerRef.current = setTimeout(() => {
        setToast(null);
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(null);
  }, []);

  const reloadData = useCallback(async () => {
    try {
      setStorageError(null);
      const loaded = await loadAllData();
      setTransactions(loaded.transactions);
      setCategories(loaded.categories);
      setBudgets(loaded.budgets);
      setRecurring(loaded.recurring);
      setSettings(loaded.settings);
      setResolvedTheme(applyThemeToDocument(loaded.settings.theme));
    } catch (err) {
      setStorageError(
        err instanceof Error
          ? err.message
          : "Unable to open local device storage."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadData();
  }, [reloadData]);

  // Listen for OS theme changes when using "system" mode
  useEffect(() => {
    const resolved = applyThemeToDocument(settings.theme);
    setResolvedTheme(resolved);

    if (settings.theme !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => {
      setResolvedTheme(applyThemeToDocument("system"));
    };
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [settings.theme]);

  // Track online/offline status & register PWA service worker
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(window.navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if (
      "serviceWorker" in navigator &&
      process.env.NODE_ENV === "production"
    ) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Service worker registration failed silently
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const addTransaction = useCallback(
    async (input: TransactionInput): Promise<Transaction> => {
      const now = new Date().toISOString();
      const record: Transaction = {
        id: createId("tx"),
        type: input.type,
        amountPaise: Math.round(input.amountPaise),
        title: input.title.trim(),
        categoryId: input.categoryId,
        date: input.date,
        paymentMethod: input.paymentMethod,
        notes: input.notes.trim(),
        recurringRuleId: input.recurringRuleId,
        recurringOccurrenceDate: input.recurringOccurrenceDate,
        createdAt: now,
        updatedAt: now,
      };
      await putTransaction(record);
      setTransactions((prev) => sortTransactions([record, ...prev]));
      return record;
    },
    []
  );

  const updateTransaction = useCallback(
    async (id: string, input: TransactionInput): Promise<Transaction> => {
      const existing = transactions.find((t) => t.id === id);
      const now = new Date().toISOString();
      const updated: Transaction = {
        id,
        type: input.type,
        amountPaise: Math.round(input.amountPaise),
        title: input.title.trim(),
        categoryId: input.categoryId,
        date: input.date,
        paymentMethod: input.paymentMethod,
        notes: input.notes.trim(),
        recurringRuleId: input.recurringRuleId ?? existing?.recurringRuleId,
        recurringOccurrenceDate:
          input.recurringOccurrenceDate ?? existing?.recurringOccurrenceDate,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      await putTransaction(updated);
      setTransactions((prev) =>
        sortTransactions(prev.map((t) => (t.id === id ? updated : t)))
      );
      return updated;
    },
    [transactions]
  );

  const deleteTransaction = useCallback(async (id: string): Promise<void> => {
    await removeTransaction(id);
    setTransactions((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addCategory = useCallback(
    async (input: CategoryInput): Promise<Category> => {
      const sameType = categories.filter((c) => c.type === input.type);
      const maxOrder = sameType.reduce(
        (acc, c) => Math.max(acc, c.sortOrder),
        0
      );
      const record: Category = {
        id: createId(input.type === "expense" ? "exp" : "inc"),
        name: input.name.trim(),
        type: input.type,
        icon: input.icon,
        color: input.color,
        isDefault: false,
        sortOrder: maxOrder + 1,
        createdAt: new Date().toISOString(),
      };
      await putCategory(record);
      setCategories((prev) => sortCategories([...prev, record]));
      return record;
    },
    [categories]
  );

  const updateCategory = useCallback(
    async (id: string, patch: Partial<CategoryInput>): Promise<Category> => {
      const existing = categories.find((c) => c.id === id);
      if (!existing) {
        throw new Error("Category not found.");
      }
      const updated: Category = {
        ...existing,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
        icon: patch.icon ?? existing.icon,
        color: patch.color ?? existing.color,
      };
      await putCategory(updated);
      setCategories((prev) =>
        sortCategories(prev.map((c) => (c.id === id ? updated : c)))
      );
      return updated;
    },
    [categories]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      const target = categories.find((c) => c.id === id);
      if (!target) {
        throw new Error("Category not found.");
      }
      const result = await removeCategoryAndReassign(target.id, target.type);
      await reloadData();
      return result;
    },
    [categories, reloadData]
  );

  const upsertBudget = useCallback(async (input: BudgetInput): Promise<Budget> => {
    const id =
      input.scope === "overall" ? "overall" : `cat:${input.categoryId}`;
    const record: Budget = {
      id,
      scope: input.scope,
      categoryId: input.scope === "category" ? input.categoryId : undefined,
      amountPaise: Math.round(input.amountPaise),
      startMonth: input.startMonth,
      updatedAt: new Date().toISOString(),
    };
    await putBudget(record);
    setBudgets((prev) => {
      const exists = prev.some((b) => b.id === id);
      return exists ? prev.map((b) => (b.id === id ? record : b)) : [...prev, record];
    });
    return record;
  }, []);

  const deleteBudget = useCallback(async (id: string): Promise<void> => {
    await removeBudget(id);
    setBudgets((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const addRecurringRule = useCallback(
    async (input: RecurringInput): Promise<RecurringRule> => {
      const now = new Date().toISOString();
      const record: RecurringRule = {
        id: createId("rec"),
        type: input.type,
        title: input.title.trim(),
        amountPaise: Math.round(input.amountPaise),
        categoryId: input.categoryId,
        paymentMethod: input.paymentMethod,
        notes: input.notes.trim(),
        frequency: input.frequency,
        startDate: input.startDate,
        endDate: input.endDate || undefined,
        isActive: input.isActive !== false,
        skippedDates: [],
        createdAt: now,
        updatedAt: now,
      };
      await putRecurringRule(record);
      setRecurring((prev) => [...prev, record]);
      return record;
    },
    []
  );

  const updateRecurringRule = useCallback(
    async (
      id: string,
      patch: Partial<RecurringInput>
    ): Promise<RecurringRule> => {
      const existing = recurring.find((r) => r.id === id);
      if (!existing) {
        throw new Error("Recurring transaction not found.");
      }
      const updated: RecurringRule = {
        ...existing,
        type: patch.type ?? existing.type,
        title: patch.title !== undefined ? patch.title.trim() : existing.title,
        amountPaise:
          patch.amountPaise !== undefined
            ? Math.round(patch.amountPaise)
            : existing.amountPaise,
        categoryId: patch.categoryId ?? existing.categoryId,
        paymentMethod: patch.paymentMethod ?? existing.paymentMethod,
        notes: patch.notes !== undefined ? patch.notes.trim() : existing.notes,
        frequency: patch.frequency ?? existing.frequency,
        startDate: patch.startDate ?? existing.startDate,
        endDate:
          patch.endDate !== undefined
            ? patch.endDate || undefined
            : existing.endDate,
        isActive: patch.isActive ?? existing.isActive,
        updatedAt: new Date().toISOString(),
      };
      await putRecurringRule(updated);
      setRecurring((prev) => prev.map((r) => (r.id === id ? updated : r)));
      return updated;
    },
    [recurring]
  );

  const deleteRecurringRule = useCallback(async (id: string): Promise<void> => {
    await removeRecurringRule(id);
    setRecurring((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const recordScheduledOccurrence = useCallback(
    async (occurrence: ScheduledOccurrence): Promise<Transaction> => {
      const { rule, date } = occurrence;
      // Remove from skippedDates if it had been skipped previously
      if (rule.skippedDates.includes(date)) {
        const updatedRule: RecurringRule = {
          ...rule,
          skippedDates: rule.skippedDates.filter((d) => d !== date),
          updatedAt: new Date().toISOString(),
        };
        await putRecurringRule(updatedRule);
        setRecurring((prev) =>
          prev.map((r) => (r.id === rule.id ? updatedRule : r))
        );
      }

      return addTransaction({
        type: rule.type,
        amountPaise: rule.amountPaise,
        title: rule.title,
        categoryId: rule.categoryId,
        date,
        paymentMethod: rule.paymentMethod,
        notes: rule.notes,
        recurringRuleId: rule.id,
        recurringOccurrenceDate: date,
      });
    },
    [addTransaction]
  );

  const skipScheduledOccurrence = useCallback(
    async (ruleId: string, date: string): Promise<void> => {
      const existing = recurring.find((r) => r.id === ruleId);
      if (!existing || existing.skippedDates.includes(date)) return;
      const updated: RecurringRule = {
        ...existing,
        skippedDates: [...existing.skippedDates, date],
        updatedAt: new Date().toISOString(),
      };
      await putRecurringRule(updated);
      setRecurring((prev) => prev.map((r) => (r.id === ruleId ? updated : r)));
    },
    [recurring]
  );

  const unskipScheduledOccurrence = useCallback(
    async (ruleId: string, date: string): Promise<void> => {
      const existing = recurring.find((r) => r.id === ruleId);
      if (!existing || !existing.skippedDates.includes(date)) return;
      const updated: RecurringRule = {
        ...existing,
        skippedDates: existing.skippedDates.filter((d) => d !== date),
        updatedAt: new Date().toISOString(),
      };
      await putRecurringRule(updated);
      setRecurring((prev) => prev.map((r) => (r.id === ruleId ? updated : r)));
    },
    [recurring]
  );

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>): Promise<void> => {
      const next: AppSettings = { ...settings, ...patch, currency: "INR" };
      await putSettings(next);
      setSettings(next);
      setResolvedTheme(applyThemeToDocument(next.theme));
    },
    [settings]
  );

  const importBackup = useCallback(
    async (payload: BackupPayloadV1): Promise<void> => {
      await replaceAllDataFromBackup(payload);
      await reloadData();
    },
    [reloadData]
  );

  const clearAllData = useCallback(async (): Promise<void> => {
    await clearAllUserData(settings.theme);
    await reloadData();
  }, [reloadData, settings.theme]);

  const value = useMemo<FinanceContextValue>(
    () => ({
      isLoading,
      isOnline,
      storageError,
      transactions,
      categories,
      budgets,
      recurring,
      settings,
      resolvedTheme,
      selectedMonth,
      setSelectedMonth,
      toast,
      showToast,
      dismissToast,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      upsertBudget,
      deleteBudget,
      addRecurringRule,
      updateRecurringRule,
      deleteRecurringRule,
      recordScheduledOccurrence,
      skipScheduledOccurrence,
      unskipScheduledOccurrence,
      updateSettings,
      importBackup,
      clearAllData,
      reloadData,
    }),
    [
      isLoading,
      isOnline,
      storageError,
      transactions,
      categories,
      budgets,
      recurring,
      settings,
      resolvedTheme,
      selectedMonth,
      toast,
      showToast,
      dismissToast,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      addCategory,
      updateCategory,
      deleteCategory,
      upsertBudget,
      deleteBudget,
      addRecurringRule,
      updateRecurringRule,
      deleteRecurringRule,
      recordScheduledOccurrence,
      skipScheduledOccurrence,
      unskipScheduledOccurrence,
      updateSettings,
      importBackup,
      clearAllData,
      reloadData,
    ]
  );

  return (
    <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>
  );
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider.");
  }
  return ctx;
}
