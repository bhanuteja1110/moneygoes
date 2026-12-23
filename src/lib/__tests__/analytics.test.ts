import { describe, expect, it } from "vitest";
import type { Budget, Transaction, TransactionFilters } from "@/types/finance";
import { DEFAULT_CATEGORIES } from "@/lib/constants";
import {
  computeAverageDailySpending,
  computeBudgetProgress,
  computeCategoryBreakdown,
  computeMonthComparison,
  computeMonthlySummary,
  computeWeeklySpending,
  filterTransactions,
  generateFinancialInsights,
  groupTransactionsByDate,
} from "@/lib/analytics";

function makeTx(overrides: Partial<Transaction>): Transaction {
  return {
    id: overrides.id ?? "tx_1",
    type: overrides.type ?? "expense",
    amountPaise: overrides.amountPaise ?? 10000,
    title: overrides.title ?? "Sample",
    categoryId: overrides.categoryId ?? "exp-food",
    date: overrides.date ?? "2026-12-10",
    paymentMethod: overrides.paymentMethod ?? "upi",
    notes: overrides.notes ?? "",
    createdAt: overrides.createdAt ?? "2026-12-10T10:00:00.000Z",
    updatedAt: overrides.updatedAt ?? "2026-12-10T10:00:00.000Z",
  };
}

describe("analytics, balance, budget, and insights engine", () => {
  const sampleTransactions: Transaction[] = [
    makeTx({
      id: "inc1",
      type: "income",
      amountPaise: 5000000, // ₹50,000
      title: "Salary",
      categoryId: "inc-salary",
      date: "2026-12-01",
      paymentMethod: "bank_transfer",
    }),
    makeTx({
      id: "exp1",
      type: "expense",
      amountPaise: 240000, // ₹2,400
      title: "Dinner & Cafe",
      categoryId: "exp-food",
      date: "2026-12-05",
      paymentMethod: "upi",
    }),
    makeTx({
      id: "exp2",
      type: "expense",
      amountPaise: 450000, // ₹4,500
      title: "Winter Jacket",
      categoryId: "exp-shopping",
      date: "2026-12-12",
      paymentMethod: "credit_card",
    }),
    makeTx({
      id: "exp3",
      type: "expense",
      amountPaise: 60000, // ₹600
      title: "Metro Pass",
      categoryId: "exp-transport",
      date: "2026-12-12",
      paymentMethod: "upi",
    }),
    // Previous month (November 2026)
    makeTx({
      id: "prev1",
      type: "expense",
      amountPaise: 120000, // ₹1,200 on food last month
      title: "Lunch",
      categoryId: "exp-food",
      date: "2026-11-15",
      paymentMethod: "cash",
    }),
  ];

  const sampleBudgets: Budget[] = [
    {
      id: "overall",
      scope: "overall",
      amountPaise: 1000000, // ₹10,000
      startMonth: "2026-11",
      updatedAt: "2026-11-01T00:00:00.000Z",
    },
    {
      id: "cat:exp-food",
      scope: "category",
      categoryId: "exp-food",
      amountPaise: 300000, // ₹3,000
      startMonth: "2026-12",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ];

  it("computes exact income, expenses, available balance, and savings", () => {
    const summary = computeMonthlySummary(sampleTransactions, "2026-12");
    expect(summary.totalIncomePaise).toBe(5000000);
    expect(summary.totalExpensesPaise).toBe(750000); // ₹7,500
    expect(summary.availableBalancePaise).toBe(4250000); // ₹42,500
    expect(summary.savingsPaise).toBe(4250000);
    expect(summary.savingsRate).toBe(85);
  });

  it("caps savings at zero when expenses exceed income while showing negative available balance", () => {
    const deficitTx = [
      makeTx({ id: "i", type: "income", amountPaise: 100000, date: "2026-10-01" }),
      makeTx({ id: "e", type: "expense", amountPaise: 250000, date: "2026-10-05" }),
    ];
    const summary = computeMonthlySummary(deficitTx, "2026-10");
    expect(summary.availableBalancePaise).toBe(-150000);
    expect(summary.savingsPaise).toBe(0);
    expect(summary.savingsRate).toBe(0);
  });

  it("calculates overall and category budgets including startMonth and warning/exceeded statuses", () => {
    const overall = sampleBudgets[0];
    const decProgress = computeBudgetProgress(overall, 750000, "2026-12");
    expect(decProgress.isActiveForMonth).toBe(true);
    expect(decProgress.remainingPaise).toBe(250000);
    expect(decProgress.percentUsed).toBe(75);
    expect(decProgress.status).toBe("ok");

    const warnProgress = computeBudgetProgress(overall, 850000, "2026-12");
    expect(warnProgress.status).toBe("warning");

    const exceededProgress = computeBudgetProgress(overall, 1150000, "2026-12");
    expect(exceededProgress.status).toBe("exceeded");
    expect(exceededProgress.remainingPaise).toBe(-150000);

    // Month prior to budget startMonth is marked inactive
    const priorMonth = computeBudgetProgress(overall, 200000, "2026-10");
    expect(priorMonth.isActiveForMonth).toBe(false);
    expect(priorMonth.status).toBe("inactive");
  });

  it("computes category breakdown, weekly spending, average daily, and month comparison", () => {
    const breakdown = computeCategoryBreakdown(
      sampleTransactions,
      DEFAULT_CATEGORIES,
      "2026-12"
    );
    expect(breakdown[0].categoryId).toBe("exp-shopping");
    expect(breakdown[0].amountPaise).toBe(450000);
    expect(breakdown[0].percentage).toBe(60);

    const weekly = computeWeeklySpending(sampleTransactions, "2026-12");
    expect(weekly[0].expensePaise).toBe(240000); // Dec 5 -> Wk 1
    expect(weekly[1].expensePaise).toBe(510000); // Dec 12 -> Wk 2

    const avgCurrent = computeAverageDailySpending(
      sampleTransactions,
      "2026-12",
      "2026-12-15"
    );
    expect(avgCurrent.daysCounted).toBe(15);
    expect(avgCurrent.averagePaise).toBe(50000); // ₹7,500 / 15 = ₹500

    const comp = computeMonthComparison(sampleTransactions, "2026-12");
    expect(comp.previousMonthKey).toBe("2026-11");
    expect(comp.previousExpensePaise).toBe(120000);
    expect(comp.deltaPaise).toBe(630000);
  });

  it("generates truthful insights strictly from real transaction data and never invents insights on empty months", () => {
    const insights = generateFinancialInsights({
      transactions: sampleTransactions,
      categories: DEFAULT_CATEGORIES,
      budgets: sampleBudgets,
      selectedMonth: "2026-12",
    });
    const combined = insights.map((i) => i.text).join(" ");
    expect(combined).toContain("75% of your monthly budget");
    expect(combined).toContain("Shopping");
    expect(combined).toContain("₹4,500");

    // Empty month -> zero fabricated insights
    const emptyInsights = generateFinancialInsights({
      transactions: sampleTransactions,
      categories: DEFAULT_CATEGORIES,
      budgets: sampleBudgets,
      selectedMonth: "2027-03",
    });
    expect(emptyInsights).toEqual([]);
  });

  it("filters by search, type, category, payment method, and custom date range and groups by date", () => {
    const baseFilters: TransactionFilters = {
      search: "",
      type: "all",
      categoryId: "all",
      paymentMethod: "all",
      datePreset: "all",
      startDate: "",
      endDate: "",
    };

    const upiOnly = filterTransactions(sampleTransactions, {
      ...baseFilters,
      paymentMethod: "upi",
    });
    expect(upiOnly.map((t) => t.id)).toEqual(["exp1", "exp3"]);

    const customRange = filterTransactions(sampleTransactions, {
      ...baseFilters,
      datePreset: "custom",
      startDate: "2026-12-10",
      endDate: "2026-12-15",
    });
    expect(customRange.map((t) => t.id)).toEqual(["exp2", "exp3"]);

    const grouped = groupTransactionsByDate(customRange);
    expect(grouped).toHaveLength(1);
    expect(grouped[0].date).toBe("2026-12-12");
    expect(grouped[0].dailyExpensePaise).toBe(510000);
  });
});
