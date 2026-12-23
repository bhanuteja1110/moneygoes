import type {
  AppSettings,
  BackupPayloadV1,
  Budget,
  Category,
  CategoryColorKey,
  CategoryIconKey,
  PaymentMethod,
  RecurringFrequency,
  RecurringRule,
  ThemeMode,
  Transaction,
  TransactionType,
} from "@/types/finance";
import {
  AVAILABLE_CATEGORY_ICONS,
  CATEGORY_COLORS,
  DEFAULT_SETTINGS,
  getPaymentMethodLabel,
  PAYMENT_METHODS,
  RECURRING_FREQUENCIES,
} from "@/lib/constants";
import { MAX_AMOUNT_PAISE, paiseToPlainRupees } from "@/lib/currency";
import { isValidDateString, isValidMonthKey } from "@/lib/date";

const VALID_TYPES = new Set<TransactionType>(["expense", "income"]);
const VALID_PAYMENT_METHODS = new Set<PaymentMethod>(
  PAYMENT_METHODS.map((m) => m.value)
);
const VALID_FREQUENCIES = new Set<RecurringFrequency>(
  RECURRING_FREQUENCIES.map((f) => f.value)
);
const VALID_THEMES = new Set<ThemeMode>(["light", "dark", "system"]);
const VALID_ICONS = new Set<CategoryIconKey>(AVAILABLE_CATEGORY_ICONS);
const VALID_COLORS = new Set<CategoryColorKey>(
  CATEGORY_COLORS.map((c) => c.key)
);

export function createBackupPayload(params: {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  recurring: RecurringRule[];
  settings: AppSettings;
}): BackupPayloadV1 {
  return {
    app: "MoneyGoes",
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: {
      transactions: params.transactions,
      categories: params.categories,
      budgets: params.budgets,
      recurring: params.recurring,
      settings: params.settings,
    },
  };
}

function escapeCSVCell(value: string): string {
  const needsQuotes = /[",\r\n]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

export function transactionsToCSV(
  transactions: Transaction[],
  categories: Category[]
): string {
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const header = [
    "Date",
    "Type",
    "Title",
    "Category",
    "Payment Method",
    "Amount (INR)",
    "Notes",
  ];

  const sorted = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  const rows = sorted.map((tx) => [
    tx.date,
    tx.type === "income" ? "Income" : "Expense",
    tx.title,
    catMap.get(tx.categoryId) ?? "Other",
    getPaymentMethodLabel(tx.paymentMethod),
    paiseToPlainRupees(tx.amountPaise),
    tx.notes ?? "",
  ]);

  return [header, ...rows]
    .map((row) => row.map((cell) => escapeCSVCell(String(cell))).join(","))
    .join("\r\n");
}

export interface BackupValidationSuccess {
  valid: true;
  payload: BackupPayloadV1;
  summary: {
    transactionCount: number;
    categoryCount: number;
    budgetCount: number;
    recurringCount: number;
    exportedAt: string;
  };
}

export interface BackupValidationFailure {
  valid: false;
  errors: string[];
}

export type BackupValidationResult =
  | BackupValidationSuccess
  | BackupValidationFailure;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidPaise(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= MAX_AMOUNT_PAISE
  );
}

/**
 * Strictly validates an imported JSON backup before any existing IndexedDB records are touched.
 */
export function validateBackupJSON(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      errors: ["The selected file is not valid JSON."],
    };
  }

  if (!isRecord(parsed)) {
    return {
      valid: false,
      errors: ["Backup file root must be a JSON object."],
    };
  }

  const errors: string[] = [];

  if (parsed.app !== "MoneyGoes") {
    errors.push("This file does not appear to be a MoneyGoes backup.");
  }
  if (parsed.schemaVersion !== 1) {
    errors.push("Unsupported backup schema version.");
  }
  if (!isRecord(parsed.data)) {
    errors.push("Backup file is missing its data payload.");
    return { valid: false, errors };
  }

  const data = parsed.data;
  if (!Array.isArray(data.categories)) {
    errors.push("Backup categories must be a list.");
  }
  if (!Array.isArray(data.transactions)) {
    errors.push("Backup transactions must be a list.");
  }
  if (!Array.isArray(data.budgets)) {
    errors.push("Backup budgets must be a list.");
  }
  if (!Array.isArray(data.recurring)) {
    errors.push("Backup recurring transactions must be a list.");
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const rawCategories = data.categories as unknown[];
  const rawTransactions = data.transactions as unknown[];
  const rawBudgets = data.budgets as unknown[];
  const rawRecurring = data.recurring as unknown[];

  const categories: Category[] = [];
  const categoryIds = new Set<string>();

  for (let i = 0; i < rawCategories.length; i++) {
    const item = rawCategories[i];
    if (!isRecord(item)) {
      errors.push(`Category #${i + 1} is malformed.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    const type = item.type as TransactionType;
    const icon = item.icon as CategoryIconKey;
    const color = item.color as CategoryColorKey;

    if (!id || !name) {
      errors.push(`Category #${i + 1} is missing an id or name.`);
      continue;
    }
    if (!VALID_TYPES.has(type)) {
      errors.push(`Category "${name}" has an invalid type.`);
      continue;
    }
    categoryIds.add(id);
    categories.push({
      id,
      name,
      type,
      icon: VALID_ICONS.has(icon) ? icon : "tag",
      color: VALID_COLORS.has(color) ? color : "slate",
      isDefault: Boolean(item.isDefault),
      sortOrder: typeof item.sortOrder === "number" ? item.sortOrder : i + 1,
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt
          : new Date().toISOString(),
    });
  }

  const transactions: Transaction[] = [];
  for (let i = 0; i < rawTransactions.length; i++) {
    const item = rawTransactions[i];
    if (!isRecord(item)) {
      errors.push(`Transaction #${i + 1} is malformed.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const type = item.type as TransactionType;
    const categoryId =
      typeof item.categoryId === "string" ? item.categoryId.trim() : "";
    const date = typeof item.date === "string" ? item.date.trim() : "";
    const paymentMethod = item.paymentMethod as PaymentMethod;

    if (!id || !title) {
      errors.push(`Transaction #${i + 1} is missing an id or title.`);
      continue;
    }
    if (!VALID_TYPES.has(type)) {
      errors.push(`Transaction "${title}" has an invalid type.`);
      continue;
    }
    if (!isValidPaise(item.amountPaise)) {
      errors.push(`Transaction "${title}" has an invalid amount.`);
      continue;
    }
    if (!isValidDateString(date)) {
      errors.push(`Transaction "${title}" has an invalid date.`);
      continue;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      errors.push(`Transaction "${title}" has an invalid payment method.`);
      continue;
    }
    if (categories.length > 0 && !categoryIds.has(categoryId)) {
      errors.push(`Transaction "${title}" references an unknown category.`);
      continue;
    }

    transactions.push({
      id,
      type,
      amountPaise: item.amountPaise,
      title,
      categoryId,
      date,
      paymentMethod,
      notes: typeof item.notes === "string" ? item.notes : "",
      recurringRuleId:
        typeof item.recurringRuleId === "string"
          ? item.recurringRuleId
          : undefined,
      recurringOccurrenceDate:
        typeof item.recurringOccurrenceDate === "string" &&
        isValidDateString(item.recurringOccurrenceDate)
          ? item.recurringOccurrenceDate
          : undefined,
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt
          : new Date().toISOString(),
      updatedAt:
        typeof item.updatedAt === "string"
          ? item.updatedAt
          : new Date().toISOString(),
    });
  }

  const budgets: Budget[] = [];
  for (let i = 0; i < rawBudgets.length; i++) {
    const item = rawBudgets[i];
    if (!isRecord(item)) {
      errors.push(`Budget #${i + 1} is malformed.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const scope = item.scope;
    const startMonth =
      typeof item.startMonth === "string" ? item.startMonth.trim() : "";

    if (!id || (scope !== "overall" && scope !== "category")) {
      errors.push(`Budget #${i + 1} has an invalid scope or id.`);
      continue;
    }
    if (!isValidPaise(item.amountPaise)) {
      errors.push(`Budget #${i + 1} has an invalid amount.`);
      continue;
    }
    if (!isValidMonthKey(startMonth)) {
      errors.push(`Budget #${i + 1} has an invalid start month.`);
      continue;
    }
    if (
      scope === "category" &&
      (typeof item.categoryId !== "string" || !item.categoryId.trim())
    ) {
      errors.push(`Category budget #${i + 1} is missing a category id.`);
      continue;
    }

    budgets.push({
      id,
      scope,
      categoryId:
        scope === "category" && typeof item.categoryId === "string"
          ? item.categoryId
          : undefined,
      amountPaise: item.amountPaise,
      startMonth,
      updatedAt:
        typeof item.updatedAt === "string"
          ? item.updatedAt
          : new Date().toISOString(),
    });
  }

  const recurring: RecurringRule[] = [];
  for (let i = 0; i < rawRecurring.length; i++) {
    const item = rawRecurring[i];
    if (!isRecord(item)) {
      errors.push(`Recurring rule #${i + 1} is malformed.`);
      continue;
    }
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const title = typeof item.title === "string" ? item.title.trim() : "";
    const type = item.type as TransactionType;
    const frequency = item.frequency as RecurringFrequency;
    const paymentMethod = item.paymentMethod as PaymentMethod;
    const startDate =
      typeof item.startDate === "string" ? item.startDate.trim() : "";
    const endDate =
      typeof item.endDate === "string" && item.endDate.trim()
        ? item.endDate.trim()
        : undefined;
    const categoryId =
      typeof item.categoryId === "string" ? item.categoryId.trim() : "";

    if (!id || !title || !categoryId) {
      errors.push(`Recurring rule #${i + 1} is missing required fields.`);
      continue;
    }
    if (!VALID_TYPES.has(type)) {
      errors.push(`Recurring rule "${title}" has an invalid type.`);
      continue;
    }
    if (!isValidPaise(item.amountPaise)) {
      errors.push(`Recurring rule "${title}" has an invalid amount.`);
      continue;
    }
    if (!VALID_FREQUENCIES.has(frequency)) {
      errors.push(`Recurring rule "${title}" has an invalid frequency.`);
      continue;
    }
    if (!VALID_PAYMENT_METHODS.has(paymentMethod)) {
      errors.push(`Recurring rule "${title}" has an invalid payment method.`);
      continue;
    }
    if (!isValidDateString(startDate)) {
      errors.push(`Recurring rule "${title}" has an invalid start date.`);
      continue;
    }
    if (endDate && (!isValidDateString(endDate) || endDate < startDate)) {
      errors.push(`Recurring rule "${title}" has an invalid end date.`);
      continue;
    }

    const skippedDates = Array.isArray(item.skippedDates)
      ? item.skippedDates.filter(
          (d): d is string => typeof d === "string" && isValidDateString(d)
        )
      : [];

    recurring.push({
      id,
      type,
      title,
      amountPaise: item.amountPaise,
      categoryId,
      paymentMethod,
      notes: typeof item.notes === "string" ? item.notes : "",
      frequency,
      startDate,
      endDate,
      isActive: item.isActive !== false,
      skippedDates,
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt
          : new Date().toISOString(),
      updatedAt:
        typeof item.updatedAt === "string"
          ? item.updatedAt
          : new Date().toISOString(),
    });
  }

  if (errors.length > 0) {
    return { valid: false, errors: errors.slice(0, 8) };
  }

  const rawSettings = isRecord(data.settings) ? data.settings : {};
  const settings: AppSettings = {
    theme: VALID_THEMES.has(rawSettings.theme as ThemeMode)
      ? (rawSettings.theme as ThemeMode)
      : DEFAULT_SETTINGS.theme,
    currency: "INR",
    userName:
      typeof rawSettings.userName === "string"
        ? rawSettings.userName.slice(0, 40)
        : "",
    defaultPaymentMethod: VALID_PAYMENT_METHODS.has(
      rawSettings.defaultPaymentMethod as PaymentMethod
    )
      ? (rawSettings.defaultPaymentMethod as PaymentMethod)
      : DEFAULT_SETTINGS.defaultPaymentMethod,
  };

  const exportedAt =
    typeof parsed.exportedAt === "string"
      ? parsed.exportedAt
      : new Date().toISOString();

  return {
    valid: true,
    payload: {
      app: "MoneyGoes",
      schemaVersion: 1,
      exportedAt,
      data: {
        transactions,
        categories,
        budgets,
        recurring,
        settings,
      },
    },
    summary: {
      transactionCount: transactions.length,
      categoryCount: categories.length,
      budgetCount: budgets.length,
      recurringCount: recurring.length,
      exportedAt,
    },
  };
}
