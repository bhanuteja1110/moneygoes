"use client";

import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Lightbulb,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { TransactionType } from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { MonthSelector } from "@/components/ui/MonthSelector";
import { EmptyState } from "@/components/ui/EmptyState";
import { CategoryBadge } from "@/components/CategoryIcon";
import {
  computeAverageDailySpending,
  computeCategoryBreakdown,
  computeMonthComparison,
  computeMonthlySummary,
  computeSixMonthTrend,
  computeWeeklySpending,
  generateFinancialInsights,
} from "@/lib/analytics";
import { formatINR } from "@/lib/currency";
import {
  formatMonthYear,
  formatShortMonthYear,
  getTodayDateString,
} from "@/lib/date";
import { getCategoryColor } from "@/lib/constants";

interface AnalyticsScreenProps {
  onOpenAdd: (defaultType?: TransactionType) => void;
}

export function AnalyticsScreen({ onOpenAdd }: AnalyticsScreenProps) {
  const {
    transactions,
    categories,
    budgets,
    resolvedTheme,
    selectedMonth,
    setSelectedMonth,
  } = useFinance();

  const todayStr = getTodayDateString();
  const isDark = resolvedTheme === "dark";

  const summary = useMemo(
    () => computeMonthlySummary(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const breakdown = useMemo(
    () => computeCategoryBreakdown(transactions, categories, selectedMonth),
    [transactions, categories, selectedMonth]
  );

  const weekly = useMemo(
    () => computeWeeklySpending(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const sixMonthTrend = useMemo(
    () => computeSixMonthTrend(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const avgDaily = useMemo(
    () => computeAverageDailySpending(transactions, selectedMonth, todayStr),
    [transactions, selectedMonth, todayStr]
  );

  const comparison = useMemo(
    () => computeMonthComparison(transactions, selectedMonth),
    [transactions, selectedMonth]
  );

  const insights = useMemo(
    () =>
      generateFinancialInsights({
        transactions,
        categories,
        budgets,
        selectedMonth,
      }),
    [transactions, categories, budgets, selectedMonth]
  );

  const topCategory = breakdown[0] ?? null;

  const axisColor = isDark ? "#8E8E93" : "#6E6E73";
  const gridColor = isDark ? "#272727" : "#E5E5EA";
  const primaryBarColor = isDark ? "#FFFFFF" : "#1D1D1F";
  const incomeBarColor = isDark ? "#30D158" : "#1D7A36";
  const tooltipStyle = {
    backgroundColor: isDark ? "#1F1F1F" : "#FFFFFF",
    border: `1px solid ${isDark ? "#313131" : "#E5E5EA"}`,
    borderRadius: "12px",
    fontSize: "12px",
    color: isDark ? "#FFFFFF" : "#1D1D1F",
  };

  const hasAnyMonthData = summary.transactionCount > 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="space-y-4">
        <div>
          <h1 className="heading-5 text-[var(--text-primary)]">Analytics</h1>
          <p className="caption-2 text-[var(--text-secondary)]">
            Real spending habits calculated from your recorded transactions
          </p>
        </div>
        <MonthSelector monthKey={selectedMonth} onChange={setSelectedMonth} />
      </header>

      {/* Monthly Summary Strip */}
      <section aria-label="Monthly totals" className="grid grid-cols-3 gap-2">
        <article className="surface-card min-w-0 rounded-2xl p-2.5 min-[390px]:p-3 sm:p-4">
          <p className="caption-4 truncate text-[var(--text-secondary)]">Income</p>
          <p className="body-4 min-[390px]:title-3 sm:title-2 tabular-nums-money mt-1 text-[var(--semantic-income)] truncate">
            {formatINR(summary.totalIncomePaise)}
          </p>
        </article>

        <article className="surface-card min-w-0 rounded-2xl p-2.5 min-[390px]:p-3 sm:p-4">
          <p className="caption-4 truncate text-[var(--text-secondary)]">Expenses</p>
          <p className="body-4 min-[390px]:title-3 sm:title-2 tabular-nums-money mt-1 text-[var(--text-primary)] truncate">
            {formatINR(summary.totalExpensesPaise)}
          </p>
        </article>

        <article className="surface-card min-w-0 rounded-2xl p-2.5 min-[390px]:p-3 sm:p-4">
          <p className="caption-4 truncate text-[var(--text-secondary)]">Savings</p>
          <p className="body-4 min-[390px]:title-3 sm:title-2 tabular-nums-money mt-1 text-[var(--text-primary)] truncate">
            {formatINR(summary.savingsPaise)}
          </p>
        </article>
      </section>

      {!hasAnyMonthData ? (
        <EmptyState
          icon={<BarChart3 className="h-5 w-5" strokeWidth={1.75} />}
          title={`No data for ${formatMonthYear(selectedMonth)}`}
          description="Record expenses or income in this month to see category breakdowns, weekly patterns, and accurate insights."
          actionLabel="Add transaction"
          onAction={() => onOpenAdd("expense")}
        />
      ) : (
        <>
          {/* Key Highlights: Average Daily, Highest Category, Previous Month Comparison */}
          <section
            aria-label="Spending metrics"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <article className="surface-card rounded-3xl p-4 sm:p-5">
              <p className="caption-4 text-[var(--text-secondary)]">
                Average daily spending
              </p>
              <p className="heading-5 tabular-nums-money mt-1 text-[var(--text-primary)]">
                {formatINR(avgDaily.averagePaise)}
              </p>
              <p className="caption-5 mt-1 text-[var(--text-tertiary)]">
                {avgDaily.daysCounted > 0
                  ? `Across ${avgDaily.daysCounted} ${avgDaily.daysCounted === 1 ? "day" : "days"} in ${formatMonthYear(selectedMonth)}`
                  : "No expenses recorded this month"}
              </p>
            </article>

            <article className="surface-card rounded-3xl p-4 sm:p-5">
              <p className="caption-4 text-[var(--text-secondary)]">
                Compared to {formatShortMonthYear(comparison.previousMonthKey)}
              </p>
              <div className="mt-1 flex flex-wrap items-baseline gap-2">
                <p className="heading-5 tabular-nums-money text-[var(--text-primary)]">
                  {comparison.previousExpensePaise === 0
                    ? "New month"
                    : comparison.deltaPaise === 0
                    ? "No change"
                    : formatINR(Math.abs(comparison.deltaPaise))}
                </p>
                {comparison.percentChange !== null && comparison.deltaPaise !== 0 && (
                  <span
                    className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 caption-4 tabular-nums-money ${
                      comparison.deltaPaise > 0
                        ? "bg-[var(--semantic-expense-bg)] text-[var(--semantic-expense)]"
                        : "bg-[var(--semantic-income-bg)] text-[var(--semantic-income)]"
                    }`}
                  >
                    {comparison.deltaPaise > 0 ? (
                      <ArrowUpRight className="h-3 w-3" strokeWidth={2.2} />
                    ) : (
                      <ArrowDownRight className="h-3 w-3" strokeWidth={2.2} />
                    )}
                    {Math.abs(comparison.percentChange)}%
                  </span>
                )}
              </div>
              <p className="caption-5 mt-1 text-[var(--text-tertiary)] tabular-nums-money">
                {comparison.previousExpensePaise === 0
                  ? "No expenses recorded in previous month"
                  : `Previous month spent ${formatINR(comparison.previousExpensePaise)}`}
              </p>
            </article>

            {topCategory && (
              <article className="surface-card rounded-3xl p-4 sm:p-5 sm:col-span-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <CategoryBadge category={topCategory.category} size="lg" />
                    <div className="min-w-0">
                      <p className="caption-4 text-[var(--text-secondary)]">
                        Highest spending category
                      </p>
                      <p className="title-2 truncate text-[var(--text-primary)]">
                        {topCategory.categoryName}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right tabular-nums-money">
                    <p className="title-2 text-[var(--text-primary)]">
                      {formatINR(topCategory.amountPaise)}
                    </p>
                    <p className="caption-5 text-[var(--text-tertiary)]">
                      {topCategory.percentage}% of expenses
                    </p>
                  </div>
                </div>
              </article>
            )}
          </section>

          {/* Genuine Data-Driven Insights */}
          {insights.length > 0 && (
            <section aria-label="Financial insights">
              <article className="surface-card rounded-3xl p-4 min-[390px]:p-6 space-y-3">
                <div className="flex items-center gap-2">
                  <Lightbulb
                    className="h-4 w-4 text-[var(--text-secondary)]"
                    strokeWidth={2}
                  />
                  <h2 className="title-2 text-[var(--text-primary)]">Insights</h2>
                </div>
                <ul className="space-y-2">
                  {insights.map((ins) => (
                    <li
                      key={ins.id}
                      className="surface-well flex items-start gap-2.5 rounded-2xl px-3.5 py-3"
                    >
                      <span className="mt-0.5 shrink-0">
                        {ins.tone === "positive" ? (
                          <TrendingDown
                            className="h-4 w-4 text-[var(--semantic-income)]"
                            strokeWidth={2}
                          />
                        ) : ins.tone === "warning" ? (
                          <TrendingUp
                            className="h-4 w-4 text-[var(--semantic-warning)]"
                            strokeWidth={2}
                          />
                        ) : (
                          <Lightbulb
                            className="h-4 w-4 text-[var(--text-secondary)]"
                            strokeWidth={2}
                          />
                        )}
                      </span>
                      <p className="body-5 text-[var(--text-primary)]">
                        {ins.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </article>
            </section>
          )}

          {/* Weekly Spending Bar Chart */}
          {summary.totalExpensesPaise > 0 && (
            <section aria-label="Weekly spending">
              <article className="surface-card rounded-3xl p-4 min-[390px]:p-6">
                <div className="mb-4">
                  <h2 className="title-2 text-[var(--text-primary)]">
                    Weekly Spending
                  </h2>
                  <p className="caption-5 text-[var(--text-secondary)]">
                    Spending grouped across weeks of {formatMonthYear(selectedMonth)}
                  </p>
                </div>

                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={weekly}
                      margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={gridColor}
                      />
                      <XAxis
                        dataKey="week"
                        tick={{ fill: axisColor, fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: axisColor, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(val: number) =>
                          formatINR(Math.round(val * 100), { compact: true })
                        }
                      />
                      <Tooltip
                        cursor={{
                          fill: isDark
                            ? "rgba(255,255,255,0.05)"
                            : "rgba(0,0,0,0.04)",
                        }}
                        contentStyle={tooltipStyle}
                        formatter={(value: unknown) => [
                          formatINR(Math.round(Number(value ?? 0) * 100)),
                          "Spent",
                        ]}
                        labelFormatter={(label, payload) => {
                          const range = payload?.[0]?.payload?.rangeLabel;
                          return range ? `${label} (Days ${range})` : String(label);
                        }}
                      />
                      <Bar
                        dataKey="expenseRupees"
                        fill={primaryBarColor}
                        radius={[8, 8, 4, 4]}
                        maxBarSize={42}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>
            </section>
          )}

          {/* Category Breakdown Donut & Table */}
          {breakdown.length > 0 && (
            <section aria-label="Category spending breakdown">
              <article className="surface-card rounded-3xl p-4 min-[390px]:p-6">
                <div className="mb-4">
                  <h2 className="title-2 text-[var(--text-primary)]">
                    Category Breakdown
                  </h2>
                  <p className="caption-5 text-[var(--text-secondary)]">
                    Share of total monthly expenses
                  </p>
                </div>

                <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-2">
                  <div className="mx-auto h-44 w-44 min-[375px]:h-52 min-[375px]:w-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={breakdown}
                          dataKey="amountPaise"
                          nameKey="categoryName"
                          cx="50%"
                          cy="50%"
                          innerRadius={56}
                          outerRadius={86}
                          paddingAngle={2}
                          stroke="none"
                        >
                          {breakdown.map((entry) => {
                            const token = getCategoryColor(
                              entry.category?.color ?? "slate"
                            );
                            return (
                              <Cell
                                key={entry.categoryId}
                                fill={isDark ? token.darkHex : token.hex}
                              />
                            );
                          })}
                        </Pie>
                        <Tooltip
                          contentStyle={tooltipStyle}
                          formatter={(value: unknown) => [
                            formatINR(Number(value ?? 0)),
                            "Spent",
                          ]}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2.5">
                    {breakdown.map((item) => {
                      const token = getCategoryColor(
                        item.category?.color ?? "slate"
                      );
                      return (
                        <div
                          key={item.categoryId}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${token.dotClass}`}
                            />
                            <span className="body-5 truncate text-[var(--text-primary)]">
                              {item.categoryName}
                            </span>
                          </div>
                          <div className="shrink-0 text-right tabular-nums-money">
                            <span className="body-4 text-[var(--text-primary)]">
                              {formatINR(item.amountPaise)}
                            </span>
                            <span className="caption-5 ml-1.5 text-[var(--text-tertiary)]">
                              {item.percentage}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </article>
            </section>
          )}
        </>
      )}

      {/* 6 Month Income vs Expenses Trend (always helpful across month boundaries) */}
      <section aria-label="Six month trend">
        <article className="surface-card rounded-3xl p-4 min-[390px]:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="title-2 text-[var(--text-primary)]">
                Six Month Comparison
              </h2>
              <p className="caption-5 text-[var(--text-secondary)]">
                Income and expenses ending {formatShortMonthYear(selectedMonth)}
              </p>
            </div>
            <div className="flex items-center gap-3 caption-5 text-[var(--text-secondary)]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--semantic-income)]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                Expenses
              </span>
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={sixMonthTrend}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridColor}
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: axisColor, fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val: number) =>
                    formatINR(Math.round(val * 100), { compact: true })
                  }
                />
                <Tooltip
                  cursor={{
                    fill: isDark
                      ? "rgba(255,255,255,0.05)"
                      : "rgba(0,0,0,0.04)",
                  }}
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, name: unknown) => [
                    formatINR(Math.round(Number(value ?? 0) * 100)),
                    name === "incomeRupees" ? "Income" : "Expenses",
                  ]}
                />
                <Bar
                  dataKey="incomeRupees"
                  fill={incomeBarColor}
                  radius={[6, 6, 3, 3]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expenseRupees"
                  fill={primaryBarColor}
                  radius={[6, 6, 3, 3]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>
      </section>
    </div>
  );
}
