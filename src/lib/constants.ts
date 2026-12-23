import type {
  AppSettings,
  Category,
  CategoryColorKey,
  CategoryIconKey,
  PaymentMethod,
  RecurringFrequency,
} from "@/types/finance";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  currency: "INR",
  userName: "",
  defaultPaymentMethod: "upi",
};

export interface PaymentMethodMeta {
  value: PaymentMethod;
  label: string;
  shortLabel: string;
}

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  { value: "upi", label: "UPI", shortLabel: "UPI" },
  { value: "cash", label: "Cash", shortLabel: "Cash" },
  { value: "debit_card", label: "Debit Card", shortLabel: "Debit" },
  { value: "credit_card", label: "Credit Card", shortLabel: "Credit" },
  { value: "bank_transfer", label: "Bank Transfer", shortLabel: "Bank" },
  { value: "other", label: "Other", shortLabel: "Other" },
];

export function getPaymentMethodLabel(method: PaymentMethod): string {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label ?? "Other";
}

export const RECURRING_FREQUENCIES: {
  value: RecurringFrequency;
  label: string;
}[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly" },
];

export interface CategoryColorToken {
  key: CategoryColorKey;
  label: string;
  hex: string;
  darkHex: string;
  bgClass: string;
  textClass: string;
  dotClass: string;
}

export const CATEGORY_COLORS: CategoryColorToken[] = [
  {
    key: "orange",
    label: "Orange",
    hex: "#EA580C",
    darkHex: "#FB923C",
    bgClass: "bg-orange-500/12 dark:bg-orange-400/15",
    textClass: "text-orange-600 dark:text-orange-400",
    dotClass: "bg-orange-500 dark:bg-orange-400",
  },
  {
    key: "emerald",
    label: "Emerald",
    hex: "#059669",
    darkHex: "#34D399",
    bgClass: "bg-emerald-500/12 dark:bg-emerald-400/15",
    textClass: "text-emerald-600 dark:text-emerald-400",
    dotClass: "bg-emerald-500 dark:bg-emerald-400",
  },
  {
    key: "blue",
    label: "Blue",
    hex: "#2563EB",
    darkHex: "#60A5FA",
    bgClass: "bg-blue-500/12 dark:bg-blue-400/15",
    textClass: "text-blue-600 dark:text-blue-400",
    dotClass: "bg-blue-500 dark:bg-blue-400",
  },
  {
    key: "pink",
    label: "Pink",
    hex: "#DB2777",
    darkHex: "#F472B6",
    bgClass: "bg-pink-500/12 dark:bg-pink-400/15",
    textClass: "text-pink-600 dark:text-pink-400",
    dotClass: "bg-pink-500 dark:bg-pink-400",
  },
  {
    key: "indigo",
    label: "Indigo",
    hex: "#4F46E5",
    darkHex: "#818CF8",
    bgClass: "bg-indigo-500/12 dark:bg-indigo-400/15",
    textClass: "text-indigo-600 dark:text-indigo-400",
    dotClass: "bg-indigo-500 dark:bg-indigo-400",
  },
  {
    key: "purple",
    label: "Purple",
    hex: "#7C3AED",
    darkHex: "#A78BFA",
    bgClass: "bg-purple-500/12 dark:bg-purple-400/15",
    textClass: "text-purple-600 dark:text-purple-400",
    dotClass: "bg-purple-500 dark:bg-purple-400",
  },
  {
    key: "rose",
    label: "Rose",
    hex: "#E11D48",
    darkHex: "#FB7185",
    bgClass: "bg-rose-500/12 dark:bg-rose-400/15",
    textClass: "text-rose-600 dark:text-rose-400",
    dotClass: "bg-rose-500 dark:bg-rose-400",
  },
  {
    key: "cyan",
    label: "Cyan",
    hex: "#0891B2",
    darkHex: "#22D3EE",
    bgClass: "bg-cyan-500/12 dark:bg-cyan-400/15",
    textClass: "text-cyan-600 dark:text-cyan-400",
    dotClass: "bg-cyan-500 dark:bg-cyan-400",
  },
  {
    key: "amber",
    label: "Amber",
    hex: "#D97706",
    darkHex: "#FBBF24",
    bgClass: "bg-amber-500/12 dark:bg-amber-400/15",
    textClass: "text-amber-600 dark:text-amber-400",
    dotClass: "bg-amber-500 dark:bg-amber-400",
  },
  {
    key: "teal",
    label: "Teal",
    hex: "#0D9488",
    darkHex: "#2DD4BF",
    bgClass: "bg-teal-500/12 dark:bg-teal-400/15",
    textClass: "text-teal-600 dark:text-teal-400",
    dotClass: "bg-teal-500 dark:bg-teal-400",
  },
  {
    key: "slate",
    label: "Graphite",
    hex: "#52525B",
    darkHex: "#A1A1AA",
    bgClass: "bg-zinc-500/12 dark:bg-zinc-400/15",
    textClass: "text-zinc-600 dark:text-zinc-300",
    dotClass: "bg-zinc-500 dark:bg-zinc-400",
  },
];

export function getCategoryColor(key: CategoryColorKey): CategoryColorToken {
  return CATEGORY_COLORS.find((c) => c.key === key) ?? CATEGORY_COLORS[CATEGORY_COLORS.length - 1];
}

export const AVAILABLE_CATEGORY_ICONS: CategoryIconKey[] = [
  "utensils",
  "shopping-basket",
  "car",
  "shopping-bag",
  "graduation-cap",
  "film",
  "heart-pulse",
  "smartphone",
  "sparkles",
  "plane",
  "home",
  "repeat",
  "tag",
  "briefcase",
  "laptop",
  "building-2",
  "wallet",
  "gift",
  "coffee",
  "dumbbell",
  "music",
  "book-open",
  "fuel",
  "shield",
  "zap",
  "coins",
];

const SEED_CREATED_AT = "2026-01-01T00:00:00.000Z";

export const DEFAULT_EXPENSE_OTHER_ID = "exp-other";
export const DEFAULT_INCOME_OTHER_ID = "inc-other";

export const DEFAULT_CATEGORIES: Category[] = [
  // Expense categories (13 default categories per specification)
  {
    id: "exp-food",
    name: "Food & Dining",
    type: "expense",
    icon: "utensils",
    color: "orange",
    isDefault: true,
    sortOrder: 1,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-groceries",
    name: "Groceries",
    type: "expense",
    icon: "shopping-basket",
    color: "emerald",
    isDefault: true,
    sortOrder: 2,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-transport",
    name: "Transportation",
    type: "expense",
    icon: "car",
    color: "blue",
    isDefault: true,
    sortOrder: 3,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-shopping",
    name: "Shopping",
    type: "expense",
    icon: "shopping-bag",
    color: "pink",
    isDefault: true,
    sortOrder: 4,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-education",
    name: "Education",
    type: "expense",
    icon: "graduation-cap",
    color: "indigo",
    isDefault: true,
    sortOrder: 5,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-entertainment",
    name: "Entertainment",
    type: "expense",
    icon: "film",
    color: "purple",
    isDefault: true,
    sortOrder: 6,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-health",
    name: "Health",
    type: "expense",
    icon: "heart-pulse",
    color: "rose",
    isDefault: true,
    sortOrder: 7,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-mobile",
    name: "Mobile & Internet",
    type: "expense",
    icon: "smartphone",
    color: "cyan",
    isDefault: true,
    sortOrder: 8,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-personal",
    name: "Personal Care",
    type: "expense",
    icon: "sparkles",
    color: "amber",
    isDefault: true,
    sortOrder: 9,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-travel",
    name: "Travel",
    type: "expense",
    icon: "plane",
    color: "teal",
    isDefault: true,
    sortOrder: 10,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-rent",
    name: "Rent & Bills",
    type: "expense",
    icon: "home",
    color: "blue",
    isDefault: true,
    sortOrder: 11,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "exp-subscriptions",
    name: "Subscriptions",
    type: "expense",
    icon: "repeat",
    color: "purple",
    isDefault: true,
    sortOrder: 12,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: DEFAULT_EXPENSE_OTHER_ID,
    name: "Other",
    type: "expense",
    icon: "tag",
    color: "slate",
    isDefault: true,
    sortOrder: 13,
    createdAt: SEED_CREATED_AT,
  },

  // Income categories (6 default categories per specification)
  {
    id: "inc-salary",
    name: "Salary",
    type: "income",
    icon: "briefcase",
    color: "emerald",
    isDefault: true,
    sortOrder: 1,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "inc-freelance",
    name: "Freelance",
    type: "income",
    icon: "laptop",
    color: "blue",
    isDefault: true,
    sortOrder: 2,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "inc-business",
    name: "Business",
    type: "income",
    icon: "building-2",
    color: "indigo",
    isDefault: true,
    sortOrder: 3,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "inc-allowance",
    name: "Allowance",
    type: "income",
    icon: "wallet",
    color: "teal",
    isDefault: true,
    sortOrder: 4,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: "inc-gifts",
    name: "Gifts",
    type: "income",
    icon: "gift",
    color: "pink",
    isDefault: true,
    sortOrder: 5,
    createdAt: SEED_CREATED_AT,
  },
  {
    id: DEFAULT_INCOME_OTHER_ID,
    name: "Other",
    type: "income",
    icon: "coins",
    color: "slate",
    isDefault: true,
    sortOrder: 6,
    createdAt: SEED_CREATED_AT,
  },
];
