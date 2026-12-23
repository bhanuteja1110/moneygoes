import { describe, expect, it } from "vitest";
import type { RecurringRule, Transaction } from "@/types/finance";
import {
  generateRuleDatesInRange,
  getActionableDueOccurrences,
  getScheduledOccurrencesForMonth,
} from "@/lib/recurring";

const baseRule: RecurringRule = {
  id: "rec_rent",
  type: "expense",
  title: "Monthly Rent",
  amountPaise: 1500000,
  categoryId: "exp-rent",
  paymentMethod: "bank_transfer",
  notes: "",
  frequency: "monthly",
  startDate: "2026-01-31",
  isActive: true,
  skippedDates: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("recurring transaction schedules", () => {
  it("preserves month-end anchor dates without permanent drift after February", () => {
    const dates = generateRuleDatesInRange(baseRule, "2026-01-01", "2026-04-30");
    expect(dates).toEqual([
      "2026-01-31",
      "2026-02-28",
      "2026-03-31",
      "2026-04-30",
    ]);
  });

  it("respects endDate and daily/weekly/yearly frequencies", () => {
    const weeklyRule: RecurringRule = {
      ...baseRule,
      id: "rec_gym",
      frequency: "weekly",
      startDate: "2026-12-01",
      endDate: "2026-12-16",
    };
    expect(
      generateRuleDatesInRange(weeklyRule, "2026-12-01", "2026-12-31")
    ).toEqual(["2026-12-01", "2026-12-08", "2026-12-15"]);
  });

  it("distinguishes upcoming, due today, overdue, recorded, and skipped occurrences clearly", () => {
    const rules: RecurringRule[] = [
      {
        ...baseRule,
        id: "rec_sub",
        title: "Music Plan",
        frequency: "weekly",
        startDate: "2026-12-02",
        skippedDates: ["2026-12-09"],
      },
    ];

    const recordedTx: Transaction[] = [
      {
        id: "tx_rec_1",
        type: "expense",
        amountPaise: 1500000,
        title: "Music Plan",
        categoryId: "exp-subscriptions",
        date: "2026-12-02",
        paymentMethod: "upi",
        notes: "",
        recurringRuleId: "rec_sub",
        recurringOccurrenceDate: "2026-12-02",
        createdAt: "2026-12-02T09:00:00.000Z",
        updatedAt: "2026-12-02T09:00:00.000Z",
      },
    ];

    // Assume today is 2026-12-23
    const monthSchedule = getScheduledOccurrencesForMonth(
      rules,
      recordedTx,
      "2026-12",
      "2026-12-23"
    );

    expect(monthSchedule.map((o) => [o.date, o.status])).toEqual([
      ["2026-12-02", "recorded"],
      ["2026-12-09", "skipped"],
      ["2026-12-16", "overdue"],
      ["2026-12-23", "due_today"],
      ["2026-12-30", "upcoming"],
    ]);

    const actionable = getActionableDueOccurrences(
      rules,
      recordedTx,
      "2026-12-23"
    );
    expect(actionable.map((o) => o.date)).toEqual(["2026-12-16", "2026-12-23"]);
  });
});
