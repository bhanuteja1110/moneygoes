import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type {
  AppSettings,
  BackupPayloadV1,
  Budget,
  Category,
  RecurringRule,
  Transaction,
} from "@/types/finance";
import {
  DEFAULT_CATEGORIES,
  DEFAULT_EXPENSE_OTHER_ID,
  DEFAULT_INCOME_OTHER_ID,
  DEFAULT_SETTINGS,
} from "@/lib/constants";

const DB_NAME = "moneygoes-db";
const DB_VERSION = 1;

interface MoneyGoesDBSchema extends DBSchema {
  transactions: {
    key: string;
    value: Transaction;
    indexes: {
      "by-date": string;
      "by-type": string;
      "by-category": string;
    };
  };
  categories: {
    key: string;
    value: Category;
    indexes: {
      "by-type": string;
    };
  };
  budgets: {
    key: string;
    value: Budget;
  };
  recurring: {
    key: string;
    value: RecurringRule;
  };
  settings: {
    key: string;
    value: { key: string; value: AppSettings };
  };
}

let dbPromise: Promise<IDBPDatabase<MoneyGoesDBSchema>> | null = null;

export function getDB(): Promise<IDBPDatabase<MoneyGoesDBSchema>> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("IndexedDB is not available in this environment.")
    );
  }

  if (!dbPromise) {
    dbPromise = openDB<MoneyGoesDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("transactions")) {
          const txStore = db.createObjectStore("transactions", {
            keyPath: "id",
          });
          txStore.createIndex("by-date", "date");
          txStore.createIndex("by-type", "type");
          txStore.createIndex("by-category", "categoryId");
        }

        if (!db.objectStoreNames.contains("categories")) {
          const catStore = db.createObjectStore("categories", {
            keyPath: "id",
          });
          catStore.createIndex("by-type", "type");
        }

        if (!db.objectStoreNames.contains("budgets")) {
          db.createObjectStore("budgets", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("recurring")) {
          db.createObjectStore("recurring", { keyPath: "id" });
        }

        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      },
      blocked() {
        // Another tab holds an older connection
      },
      terminated() {
        dbPromise = null;
      },
    });
  }

  return dbPromise;
}

export async function closeAndResetDBForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export interface HydratedFinanceState {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  recurring: RecurringRule[];
  settings: AppSettings;
}

/**
 * Loads all stores from IndexedDB and seeds default categories & settings on first run.
 */
export async function loadAllData(): Promise<HydratedFinanceState> {
  const db = await getDB();

  let categories = await db.getAll("categories");
  if (categories.length === 0) {
    const tx = db.transaction("categories", "readwrite");
    for (const cat of DEFAULT_CATEGORIES) {
      await tx.store.put(cat);
    }
    await tx.done;
    categories = [...DEFAULT_CATEGORIES];
  }

  let settingsRecord = await db.get("settings", "app");
  if (!settingsRecord) {
    settingsRecord = { key: "app", value: { ...DEFAULT_SETTINGS } };
    await db.put("settings", settingsRecord);
  }

  const [transactions, budgets, recurring] = await Promise.all([
    db.getAll("transactions"),
    db.getAll("budgets"),
    db.getAll("recurring"),
  ]);

  categories.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  transactions.sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  return {
    transactions,
    categories,
    budgets,
    recurring,
    settings: { ...DEFAULT_SETTINGS, ...settingsRecord.value },
  };
}

// Transactions
export async function putTransaction(txItem: Transaction): Promise<void> {
  const db = await getDB();
  await db.put("transactions", txItem);
}

export async function removeTransaction(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("transactions", id);
}

// Categories
export async function putCategory(category: Category): Promise<void> {
  const db = await getDB();
  await db.put("categories", category);
}

/**
 * Deletes a custom category atomically and reassigns any transactions or recurring rules
 * referencing it to the corresponding default "Other" category. Also removes any budget
 * dedicated to the deleted category.
 */
export async function removeCategoryAndReassign(
  categoryId: string,
  categoryType: "expense" | "income"
): Promise<{ reassignedTransactions: number; reassignedRecurring: number }> {
  const fallbackId =
    categoryType === "expense"
      ? DEFAULT_EXPENSE_OTHER_ID
      : DEFAULT_INCOME_OTHER_ID;

  if (categoryId === fallbackId) {
    throw new Error("The default Other category cannot be deleted.");
  }

  const db = await getDB();
  const tx = db.transaction(
    ["categories", "transactions", "budgets", "recurring"],
    "readwrite"
  );

  const [allTx, allRecurring] = await Promise.all([
    tx.objectStore("transactions").getAll(),
    tx.objectStore("recurring").getAll(),
  ]);

  let reassignedTransactions = 0;
  const nowIso = new Date().toISOString();

  for (const item of allTx) {
    if (item.categoryId === categoryId) {
      await tx.objectStore("transactions").put({
        ...item,
        categoryId: fallbackId,
        updatedAt: nowIso,
      });
      reassignedTransactions += 1;
    }
  }

  let reassignedRecurring = 0;
  for (const rule of allRecurring) {
    if (rule.categoryId === categoryId) {
      await tx.objectStore("recurring").put({
        ...rule,
        categoryId: fallbackId,
        updatedAt: nowIso,
      });
      reassignedRecurring += 1;
    }
  }

  await tx.objectStore("budgets").delete(`cat:${categoryId}`);
  await tx.objectStore("categories").delete(categoryId);
  await tx.done;

  return { reassignedTransactions, reassignedRecurring };
}

// Budgets
export async function putBudget(budget: Budget): Promise<void> {
  const db = await getDB();
  await db.put("budgets", budget);
}

export async function removeBudget(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("budgets", id);
}

// Recurring rules
export async function putRecurringRule(rule: RecurringRule): Promise<void> {
  const db = await getDB();
  await db.put("recurring", rule);
}

export async function removeRecurringRule(id: string): Promise<void> {
  const db = await getDB();
  await db.delete("recurring", id);
}

// Settings
export async function putSettings(settings: AppSettings): Promise<void> {
  const db = await getDB();
  await db.put("settings", { key: "app", value: settings });
}

/**
 * Atomically replaces all data from a validated backup payload.
 */
export async function replaceAllDataFromBackup(
  payload: BackupPayloadV1
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ["transactions", "categories", "budgets", "recurring", "settings"],
    "readwrite"
  );

  await Promise.all([
    tx.objectStore("transactions").clear(),
    tx.objectStore("categories").clear(),
    tx.objectStore("budgets").clear(),
    tx.objectStore("recurring").clear(),
    tx.objectStore("settings").clear(),
  ]);

  const categoriesToWrite =
    payload.data.categories.length > 0
      ? payload.data.categories
      : DEFAULT_CATEGORIES;

  for (const cat of categoriesToWrite) {
    await tx.objectStore("categories").put(cat);
  }
  for (const item of payload.data.transactions) {
    await tx.objectStore("transactions").put(item);
  }
  for (const budget of payload.data.budgets) {
    await tx.objectStore("budgets").put(budget);
  }
  for (const rule of payload.data.recurring) {
    await tx.objectStore("recurring").put(rule);
  }
  await tx.objectStore("settings").put({
    key: "app",
    value: { ...DEFAULT_SETTINGS, ...payload.data.settings },
  });

  await tx.done;
}

/**
 * Atomically clears all user records and restores default categories while preserving theme preference.
 */
export async function clearAllUserData(preserveTheme?: AppSettings["theme"]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ["transactions", "categories", "budgets", "recurring", "settings"],
    "readwrite"
  );

  await Promise.all([
    tx.objectStore("transactions").clear(),
    tx.objectStore("categories").clear(),
    tx.objectStore("budgets").clear(),
    tx.objectStore("recurring").clear(),
    tx.objectStore("settings").clear(),
  ]);

  for (const cat of DEFAULT_CATEGORIES) {
    await tx.objectStore("categories").put(cat);
  }

  await tx.objectStore("settings").put({
    key: "app",
    value: {
      ...DEFAULT_SETTINGS,
      theme: preserveTheme ?? DEFAULT_SETTINGS.theme,
    },
  });

  await tx.done;
}
