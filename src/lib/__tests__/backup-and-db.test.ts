import { beforeEach, describe, expect, it } from "vitest";
import {
  clearAllUserData,
  closeAndResetDBForTests,
  loadAllData,
  putBudget,
  putCategory,
  putRecurringRule,
  putTransaction,
  removeCategoryAndReassign,
  replaceAllDataFromBackup,
} from "@/lib/db";
import {
  createBackupPayload,
  transactionsToCSV,
  validateBackupJSON,
} from "@/lib/backup";
import { DEFAULT_CATEGORIES, DEFAULT_EXPENSE_OTHER_ID, DEFAULT_SETTINGS } from "@/lib/constants";

describe("IndexedDB persistence, custom categories, and JSON/CSV backup", () => {
  beforeEach(async () => {
    await closeAndResetDBForTests();
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase("moneygoes-db");
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  });

  it("seeds all default expense and income categories on first launch", async () => {
    const state = await loadAllData();
    expect(state.categories.length).toBe(DEFAULT_CATEGORIES.length);
    expect(state.categories.filter((c) => c.type === "expense")).toHaveLength(13);
    expect(state.categories.filter((c) => c.type === "income")).toHaveLength(6);
    expect(state.transactions).toEqual([]);
    expect(state.settings.currency).toBe("INR");
  });

  it("persists transactions, custom categories, budgets, and reassigns safely on custom category delete", async () => {
    await loadAllData();

    await putCategory({
      id: "exp-pets",
      name: "Pet Care",
      type: "expense",
      icon: "heart-pulse",
      color: "teal",
      isDefault: false,
      sortOrder: 99,
      createdAt: "2026-12-01T00:00:00.000Z",
    });

    await putTransaction({
      id: "tx_pet_1",
      type: "expense",
      amountPaise: 125000,
      title: "Vet Visit",
      categoryId: "exp-pets",
      date: "2026-12-10",
      paymentMethod: "upi",
      notes: "Annual vaccination",
      createdAt: "2026-12-10T10:00:00.000Z",
      updatedAt: "2026-12-10T10:00:00.000Z",
    });

    await putBudget({
      id: "cat:exp-pets",
      scope: "category",
      categoryId: "exp-pets",
      amountPaise: 300000,
      startMonth: "2026-12",
      updatedAt: "2026-12-01T00:00:00.000Z",
    });

    // Delete custom category -> transaction safely reassigned to Other, category budget cleaned up
    const res = await removeCategoryAndReassign("exp-pets", "expense");
    expect(res.reassignedTransactions).toBe(1);

    const after = await loadAllData();
    expect(after.categories.some((c) => c.id === "exp-pets")).toBe(false);
    expect(after.transactions[0].categoryId).toBe(DEFAULT_EXPENSE_OTHER_ID);
    expect(after.budgets.some((b) => b.id === "cat:exp-pets")).toBe(false);
  });

  it("exports CSV & JSON, rejects malformed imports, and restores validated backups cleanly", async () => {
    const initial = await loadAllData();
    const txRecord = {
      id: "tx_csv",
      type: "expense" as const,
      amountPaise: 149550,
      title: 'Coffee, "Latte"',
      categoryId: "exp-food",
      date: "2026-12-23",
      paymentMethod: "upi" as const,
      notes: "Morning stop",
      createdAt: "2026-12-23T08:00:00.000Z",
      updatedAt: "2026-12-23T08:00:00.000Z",
    };

    await putTransaction(txRecord);
    await putRecurringRule({
      id: "rec_1",
      type: "expense",
      title: "Broadband",
      amountPaise: 99900,
      categoryId: "exp-mobile",
      paymentMethod: "upi",
      notes: "",
      frequency: "monthly",
      startDate: "2026-12-05",
      isActive: true,
      skippedDates: [],
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    });

    const csv = transactionsToCSV([txRecord], initial.categories);
    expect(csv).toContain('"Coffee, ""Latte"""');
    expect(csv).toContain("1495.50");
    expect(csv).toContain("Food & Dining");

    const stateBeforeBackup = await loadAllData();
    const payload = createBackupPayload({
      ...stateBeforeBackup,
      settings: { ...DEFAULT_SETTINGS, userName: "Aarav", theme: "dark" },
    });
    const serialized = JSON.stringify(payload);

    // Invalid JSON rejected before modifying records
    expect(validateBackupJSON("{bad json").valid).toBe(false);
    expect(validateBackupJSON(JSON.stringify({ app: "OtherApp" })).valid).toBe(false);

    // Invalid amountPaise rejected
    const tampered = JSON.parse(serialized);
    tampered.data.transactions[0].amountPaise = -500;
    expect(validateBackupJSON(JSON.stringify(tampered)).valid).toBe(false);

    // Valid backup restores cleanly after full clear
    const validated = validateBackupJSON(serialized);
    expect(validated.valid).toBe(true);
    if (!validated.valid) return;

    await clearAllUserData("light");
    const cleared = await loadAllData();
    expect(cleared.transactions).toHaveLength(0);

    await replaceAllDataFromBackup(validated.payload);
    const restored = await loadAllData();
    expect(restored.transactions).toHaveLength(1);
    expect(restored.transactions[0].amountPaise).toBe(149550);
    expect(restored.recurring).toHaveLength(1);
    expect(restored.settings.userName).toBe("Aarav");
    expect(restored.settings.theme).toBe("dark");
  });
});
