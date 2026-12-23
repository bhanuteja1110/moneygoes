export type TransactionType = "expense" | "income";

export type PaymentMethod =
  | "upi"
  | "cash"
  | "debit_card"
  | "credit_card"
  | "bank_transfer"
  | "other";

export type CategoryIconKey =
  | "utensils"
  | "shopping-basket"
  | "car"
  | "shopping-bag"
  | "graduation-cap"
  | "film"
  | "heart-pulse"
  | "smartphone"
  | "sparkles"
  | "plane"
  | "home"
  | "repeat"
  | "tag"
  | "briefcase"
  | "laptop"
  | "building-2"
  | "wallet"
  | "gift"
  | "coffee"
  | "dumbbell"
  | "music"
  | "book-open"
  | "fuel"
  | "shield"
  | "zap"
  | "coins";

export type CategoryColorKey =
  | "orange"
  | "emerald"
  | "blue"
  | "pink"
  | "indigo"
  | "purple"
  | "rose"
  | "cyan"
  | "amber"
  | "teal"
  | "slate";

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  icon: CategoryIconKey;
  color: CategoryColorKey;
  isDefault: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amountPaise: number;
  title: string;
  categoryId: string;
  date: string; // YYYY-MM-DD local calendar date
  paymentMethod: PaymentMethod;
  notes: string;
  recurringRuleId?: string;
  recurringOccurrenceDate?: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
}

export type BudgetScope = "overall" | "category";

export interface Budget {
  id: string; // "overall" or `cat:${categoryId}`
  scope: BudgetScope;
  categoryId?: string;
  amountPaise: number;
  startMonth: string; // YYYY-MM
  updatedAt: string;
}

export type RecurringFrequency = "daily" | "weekly" | "monthly" | "yearly";

export interface RecurringRule {
  id: string;
  type: TransactionType;
  title: string;
  amountPaise: number;
  categoryId: string;
  paymentMethod: PaymentMethod;
  notes: string;
  frequency: RecurringFrequency;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD optional
  isActive: boolean;
  skippedDates: string[]; // YYYY-MM-DD[]
  createdAt: string;
  updatedAt: string;
}

export type ScheduledOccurrenceStatus =
  | "upcoming"
  | "due_today"
  | "overdue"
  | "recorded"
  | "skipped";

export interface ScheduledOccurrence {
  key: string; // `${ruleId}::${date}`
  ruleId: string;
  rule: RecurringRule;
  date: string; // YYYY-MM-DD
  status: ScheduledOccurrenceStatus;
  recordedTransactionId?: string;
}

export type ThemeMode = "light" | "dark" | "system";

export interface AppSettings {
  theme: ThemeMode;
  currency: "INR";
  userName: string;
  defaultPaymentMethod: PaymentMethod;
}

export interface BackupPayloadV1 {
  app: "MoneyGoes";
  schemaVersion: 1;
  exportedAt: string;
  data: {
    transactions: Transaction[];
    categories: Category[];
    budgets: Budget[];
    recurring: RecurringRule[];
    settings: AppSettings;
  };
}

export type AppTab = "home" | "transactions" | "analytics" | "budgets" | "settings";

export interface TransactionFilters {
  search: string;
  type: "all" | TransactionType;
  categoryId: string; // "all" or category id
  paymentMethod: "all" | PaymentMethod;
  datePreset: "all" | "this_month" | "last_month" | "custom";
  startDate: string; // YYYY-MM-DD or ""
  endDate: string; // YYYY-MM-DD or ""
}
