"use client";

import React from "react";
import { Repeat } from "lucide-react";
import type { Category, Transaction } from "@/types/finance";
import { CategoryBadge } from "@/components/CategoryIcon";
import { formatINR } from "@/lib/currency";
import { formatCompactDate } from "@/lib/date";
import { getPaymentMethodLabel } from "@/lib/constants";

interface TransactionRowProps {
  transaction: Transaction;
  category?: Category;
  onSelect: (transaction: Transaction) => void;
  showDate?: boolean;
  compact?: boolean;
}

export function TransactionRow({
  transaction,
  category,
  onSelect,
  showDate = true,
  compact = false,
}: TransactionRowProps) {
  const isIncome = transaction.type === "income";

  return (
    <button
      type="button"
      onClick={() => onSelect(transaction)}
      className={`group flex w-full min-w-0 items-center gap-2.5 min-[375px]:gap-3 rounded-2xl text-left transition-apple hover:bg-[var(--bg-surface-secondary)] active:scale-[0.99] focus-visible:ring-2 ${
        compact ? "px-2 py-2" : "px-2 min-[375px]:px-3 py-3"
      }`}
    >
      <CategoryBadge category={category} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="body-4 truncate text-[var(--text-primary)]">
            {transaction.title}
          </p>
          {transaction.recurringRuleId && (
            <span
              title="Recorded from recurring schedule"
              className="inline-flex shrink-0 items-center text-[var(--text-tertiary)]"
            >
              <Repeat className="h-3 w-3" strokeWidth={2} />
            </span>
          )}
        </div>

        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 caption-5 text-[var(--text-secondary)]">
          <span className="truncate">{category?.name ?? "Other"}</span>
          <span aria-hidden="true">·</span>
          <span>{getPaymentMethodLabel(transaction.paymentMethod)}</span>
          {showDate && (
            <>
              <span aria-hidden="true">·</span>
              <span>{formatCompactDate(transaction.date)}</span>
            </>
          )}
        </div>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`body-4 tabular-nums-money ${
            isIncome
              ? "text-[var(--semantic-income)]"
              : "text-[var(--text-primary)]"
          }`}
        >
          {isIncome
            ? formatINR(transaction.amountPaise, { signed: true })
            : `-${formatINR(transaction.amountPaise)}`}
        </p>
        <p className="caption-5 text-[var(--text-tertiary)]">
          {isIncome ? "Income" : "Expense"}
        </p>
      </div>
    </button>
  );
}
