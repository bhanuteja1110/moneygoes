import type {
  Budget,
  Category,
  Transaction,
  TransactionFilters,
} from "@/types/finance";
import { formatINR } from "@/lib/currency";
import {
  dateToMonthKey,
  formatShortMonth,
  getDaysInMonth,
  getMonthRange,
  getTodayDateString,
  getWeekOfMonth,
  parseDateParts,
  shiftMonth,
} from "@/lib/date";

export interface MonthlySummary {
  monthKey: string;
  totalIncomePaise: number;
  totalExpensesPaise: number;
  availableBalancePaise: number;
  savingsPaise: number;
  savingsRate: number | null; // 0..100 when totalIncomePaise > 0
  transactionCount: number;
  expenseCount: number;
  incomeCount: number;
}

export function getMonthTransactions(
  transactions: Transaction[],
  monthKey: string
): Transaction[] {
  return transactions.filter((tx) => dateToMonthKey(tx.date) === monthKey);
}

export function computeMonthlySummary(
  transactions: Transaction[],
  monthKey: string
): MonthlySummary {
  const monthTx = getMonthTransactions(transactions, monthKey);
  let totalIncomePaise = 0;
  let totalExpensesPaise = 0;
  let expenseCount = 0;
  let incomeCount = 0;

  for (const tx of monthTx) {
    if (tx.type === "income") {
      totalIncomePaise += tx.amountPaise;
      incomeCount += 1;
    } else {
      totalExpensesPaise += tx.amountPaise;
      expenseCount += 1;
    }
  }

  const availableBalancePaise = totalIncomePaise - totalExpensesPaise;
  const savingsPaise = Math.max(0, availableBalancePaise);
  const savingsRate =
    totalIncomePaise > 0
      ? Math.round((savingsPaise / totalIncomePaise) * 100)
      : null;

  return {
    monthKey,
    totalIncomePaise,
    totalExpensesPaise,
    availableBalancePaise,
    savingsPaise,
    savingsRate,
    transactionCount: monthTx.length,
    expenseCount,
    incomeCount,
  };
}

export type BudgetStatus = "inactive" | "ok" | "warning" | "exceeded";

export interface BudgetProgress {
  budget: Budget;
  isActiveForMonth: boolean;
  limitPaise: number;
  spentPaise: number;
  remainingPaise: number; // negative when exceeded
  percentUsed: number; // uncapped rounded integer percentage
  barPercent: number; // 0..100 for visual progress bar
  status: BudgetStatus;
}

export function computeBudgetProgress(
  budget: Budget,
  spentPaise: number,
  selectedMonth: string
): BudgetProgress {
  const isActiveForMonth = selectedMonth >= budget.startMonth;
  const limitPaise = budget.amountPaise;
  const remainingPaise = limitPaise - spentPaise;
  const rawPercent = limitPaise > 0 ? (spentPaise / limitPaise) * 100 : 0;
  const percentUsed = Math.round(rawPercent);
  const barPercent = Math.min(100, Math.max(0, rawPercent));

  let status: BudgetStatus = "ok";
  if (!isActiveForMonth) {
    status = "inactive";
  } else if (spentPaise > limitPaise) {
    status = "exceeded";
  } else if (rawPercent >= 80) {
    status = "warning";
  }

  return {
    budget,
    isActiveForMonth,
    limitPaise,
    spentPaise,
    remainingPaise,
    percentUsed,
    barPercent,
    status,
  };
}

export interface CategorySpendItem {
  categoryId: string;
  categoryName: string;
  category: Category | undefined;
  amountPaise: number;
  percentage: number; // 0..100 rounded to 1 decimal
  transactionCount: number;
}

export function computeCategoryBreakdown(
  transactions: Transaction[],
  categories: Category[],
  monthKey: string
): CategorySpendItem[] {
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const totals = new Map<string, { amountPaise: number; count: number }>();
  let totalExpenses = 0;

  for (const tx of transactions) {
    if (tx.type !== "expense" || dateToMonthKey(tx.date) !== monthKey) continue;
    totalExpenses += tx.amountPaise;
    const prev = totals.get(tx.categoryId) ?? { amountPaise: 0, count: 0 };
    totals.set(tx.categoryId, {
      amountPaise: prev.amountPaise + tx.amountPaise,
      count: prev.count + 1,
    });
  }

  const items: CategorySpendItem[] = [];
  for (const [categoryId, agg] of totals.entries()) {
    const category = catMap.get(categoryId);
    const percentage =
      totalExpenses > 0
        ? Math.round((agg.amountPaise / totalExpenses) * 1000) / 10
        : 0;
    items.push({
      categoryId,
      categoryName: category?.name ?? "Other",
      category,
      amountPaise: agg.amountPaise,
      percentage,
      transactionCount: agg.count,
    });
  }

  items.sort((a, b) => b.amountPaise - a.amountPaise);
  return items;
}

export interface WeeklySpendBucket {
  week: string;
  rangeLabel: string;
  expensePaise: number;
  expenseRupees: number;
}

export function computeWeeklySpending(
  transactions: Transaction[],
  monthKey: string
): WeeklySpendBucket[] {
  const daysInMonth = getDaysInMonth(monthKey);
  const buckets: WeeklySpendBucket[] = [
    { week: "Wk 1", rangeLabel: "1 to 7", expensePaise: 0, expenseRupees: 0 },
    { week: "Wk 2", rangeLabel: "8 to 14", expensePaise: 0, expenseRupees: 0 },
    { week: "Wk 3", rangeLabel: "15 to 21", expensePaise: 0, expenseRupees: 0 },
    { week: "Wk 4", rangeLabel: "22 to 28", expensePaise: 0, expenseRupees: 0 },
  ];

  if (daysInMonth > 28) {
    buckets.push({
      week: "Wk 5",
      rangeLabel: daysInMonth === 29 ? "29" : `29 to ${daysInMonth}`,
      expensePaise: 0,
      expenseRupees: 0,
    });
  }

  for (const tx of transactions) {
    if (tx.type !== "expense" || dateToMonthKey(tx.date) !== monthKey) continue;
    const wk = getWeekOfMonth(tx.date);
    const bucket = buckets[wk - 1];
    if (bucket) {
      bucket.expensePaise += tx.amountPaise;
    }
  }

  for (const b of buckets) {
    b.expenseRupees = Math.round(b.expensePaise) / 100;
  }

  return buckets;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  incomePaise: number;
  expensePaise: number;
  savingsPaise: number;
  incomeRupees: number;
  expenseRupees: number;
}

export function computeSixMonthTrend(
  transactions: Transaction[],
  selectedMonth: string
): MonthlyTrendPoint[] {
  const points: MonthlyTrendPoint[] = [];
  for (let offset = -5; offset <= 0; offset++) {
    const mKey = shiftMonth(selectedMonth, offset);
    const summary = computeMonthlySummary(transactions, mKey);
    points.push({
      monthKey: mKey,
      label: formatShortMonth(mKey),
      incomePaise: summary.totalIncomePaise,
      expensePaise: summary.totalExpensesPaise,
      savingsPaise: summary.savingsPaise,
      incomeRupees: summary.totalIncomePaise / 100,
      expenseRupees: summary.totalExpensesPaise / 100,
    });
  }
  return points;
}

export function computeAverageDailySpending(
  transactions: Transaction[],
  monthKey: string,
  todayStr: string = getTodayDateString()
): { averagePaise: number; daysCounted: number } {
  const summary = computeMonthlySummary(transactions, monthKey);
  if (summary.totalExpensesPaise === 0) {
    return { averagePaise: 0, daysCounted: 0 };
  }

  const currentMonth = dateToMonthKey(todayStr);
  let daysCounted: number;
  if (monthKey === currentMonth) {
    daysCounted = Math.max(1, parseDateParts(todayStr).day);
  } else {
    daysCounted = getDaysInMonth(monthKey);
  }

  return {
    averagePaise: Math.round(summary.totalExpensesPaise / daysCounted),
    daysCounted,
  };
}

export interface MonthComparison {
  previousMonthKey: string;
  currentExpensePaise: number;
  previousExpensePaise: number;
  deltaPaise: number;
  percentChange: number | null; // null if previousExpensePaise === 0
}

export function computeMonthComparison(
  transactions: Transaction[],
  selectedMonth: string
): MonthComparison {
  const previousMonthKey = shiftMonth(selectedMonth, -1);
  const current = computeMonthlySummary(transactions, selectedMonth);
  const previous = computeMonthlySummary(transactions, previousMonthKey);

  const deltaPaise = current.totalExpensesPaise - previous.totalExpensesPaise;
  const percentChange =
    previous.totalExpensesPaise > 0
      ? Math.round((deltaPaise / previous.totalExpensesPaise) * 100)
      : null;

  return {
    previousMonthKey,
    currentExpensePaise: current.totalExpensesPaise,
    previousExpensePaise: previous.totalExpensesPaise,
    deltaPaise,
    percentChange,
  };
}

export interface FinancialInsight {
  id: string;
  tone: "neutral" | "positive" | "warning";
  text: string;
}

/**
 * Generates concise, truthful insights calculated strictly from real transactions and budgets.
 * Never invents fictional data; returns an empty list when no relevant transactions exist.
 */
export function generateFinancialInsights(params: {
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  selectedMonth: string;
}): FinancialInsight[] {
  const { transactions, categories, budgets, selectedMonth } = params;
  const currentSummary = computeMonthlySummary(transactions, selectedMonth);
  const breakdown = computeCategoryBreakdown(
    transactions,
    categories,
    selectedMonth
  );

  if (currentSummary.transactionCount === 0) {
    return [];
  }

  const insights: FinancialInsight[] = [];
  const prevMonthKey = shiftMonth(selectedMonth, -1);
  const prevBreakdown = computeCategoryBreakdown(
    transactions,
    categories,
    prevMonthKey
  );

  // 1. Overall monthly budget insight
  const overallBudget = budgets.find((b) => b.scope === "overall");
  if (overallBudget && selectedMonth >= overallBudget.startMonth) {
    const progress = computeBudgetProgress(
      overallBudget,
      currentSummary.totalExpensesPaise,
      selectedMonth
    );
    if (progress.status === "exceeded") {
      insights.push({
        id: "budget-exceeded",
        tone: "warning",
        text: `You exceeded your monthly budget by ${formatINR(Math.abs(progress.remainingPaise))}.`,
      });
    } else if (progress.spentPaise > 0) {
      insights.push({
        id: "budget-usage",
        tone: progress.status === "warning" ? "warning" : "neutral",
        text: `You have used ${progress.percentUsed}% of your monthly budget.`,
      });
    }
  }

  // 2. Highest spending category
  if (breakdown.length > 0) {
    const top = breakdown[0];
    insights.push({
      id: "top-category",
      tone: "neutral",
      text: `Your highest spending category is ${top.categoryName} at ${formatINR(top.amountPaise)}.`,
    });
  }

  // 3. Biggest category increase or decrease vs previous month
  if (breakdown.length > 0 && prevBreakdown.length > 0) {
    const prevMap = new Map(prevBreakdown.map((item) => [item.categoryId, item.amountPaise]));
    let biggestIncrease: { name: string; diff: number } | null = null;
    let biggestDecrease: { name: string; diff: number } | null = null;

    for (const item of breakdown) {
      const prevAmt = prevMap.get(item.categoryId) ?? 0;
      const diff = item.amountPaise - prevAmt;
      if (diff > 0 && (!biggestIncrease || diff > biggestIncrease.diff)) {
        biggestIncrease = { name: item.categoryName, diff };
      } else if (diff < 0 && (!biggestDecrease || diff < biggestDecrease.diff)) {
        biggestDecrease = { name: item.categoryName, diff };
      }
    }

    if (biggestIncrease) {
      insights.push({
        id: "category-increase",
        tone: "warning",
        text: `You spent ${formatINR(biggestIncrease.diff)} more on ${biggestIncrease.name} this month.`,
      });
    } else if (biggestDecrease) {
      insights.push({
        id: "category-decrease",
        tone: "positive",
        text: `You spent ${formatINR(Math.abs(biggestDecrease.diff))} less on ${biggestDecrease.name} compared to last month.`,
      });
    }
  }

  // 4. Overall month comparison if previous month had expenses
  const comparison = computeMonthComparison(transactions, selectedMonth);
  if (comparison.previousExpensePaise > 0 && currentSummary.totalExpensesPaise > 0) {
    if (comparison.deltaPaise < 0) {
      insights.push({
        id: "month-drop",
        tone: "positive",
        text: `Total spending is ${formatINR(Math.abs(comparison.deltaPaise))} lower than last month.`,
      });
    } else if (comparison.deltaPaise > 0 && insights.length < 4) {
      insights.push({
        id: "month-rise",
        tone: "warning",
        text: `Total spending is ${formatINR(comparison.deltaPaise)} higher than last month.`,
      });
    }
  }

  // 5. Savings rate observation
  if (currentSummary.totalIncomePaise > 0 && currentSummary.savingsPaise > 0) {
    insights.push({
      id: "savings-rate",
      tone: "positive",
      text: `You saved ${formatINR(currentSummary.savingsPaise)} this month (${currentSummary.savingsRate}% of income).`,
    });
  }

  return insights.slice(0, 4);
}

export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters,
  todayStr: string = getTodayDateString()
): Transaction[] {
  const searchLower = filters.search.trim().toLowerCase();

  let effectiveStart = "";
  let effectiveEnd = "";
  if (filters.datePreset === "this_month") {
    const range = getMonthRange(dateToMonthKey(todayStr));
    effectiveStart = range.start;
    effectiveEnd = range.end;
  } else if (filters.datePreset === "last_month") {
    const range = getMonthRange(shiftMonth(dateToMonthKey(todayStr), -1));
    effectiveStart = range.start;
    effectiveEnd = range.end;
  } else if (filters.datePreset === "custom") {
    effectiveStart = filters.startDate;
    effectiveEnd = filters.endDate;
  }

  return transactions.filter((tx) => {
    if (filters.type !== "all" && tx.type !== filters.type) return false;
    if (filters.categoryId !== "all" && tx.categoryId !== filters.categoryId)
      return false;
    if (
      filters.paymentMethod !== "all" &&
      tx.paymentMethod !== filters.paymentMethod
    )
      return false;

    if (effectiveStart && tx.date < effectiveStart) return false;
    if (effectiveEnd && tx.date > effectiveEnd) return false;

    if (searchLower) {
      const titleMatch = tx.title.toLowerCase().includes(searchLower);
      const notesMatch = tx.notes.toLowerCase().includes(searchLower);
      if (!titleMatch && !notesMatch) return false;
    }

    return true;
  });
}

export interface TransactionDateGroup {
  date: string;
  transactions: Transaction[];
  dailyExpensePaise: number;
  dailyIncomePaise: number;
}

export function groupTransactionsByDate(
  transactions: Transaction[]
): TransactionDateGroup[] {
  const sorted = [...transactions].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  const groups: TransactionDateGroup[] = [];
  const map = new Map<string, TransactionDateGroup>();

  for (const tx of sorted) {
    let group = map.get(tx.date);
    if (!group) {
      group = {
        date: tx.date,
        transactions: [],
        dailyExpensePaise: 0,
        dailyIncomePaise: 0,
      };
      map.set(tx.date, group);
      groups.push(group);
    }
    group.transactions.push(tx);
    if (tx.type === "expense") {
      group.dailyExpensePaise += tx.amountPaise;
    } else {
      group.dailyIncomePaise += tx.amountPaise;
    }
  }

  return groups;
}
