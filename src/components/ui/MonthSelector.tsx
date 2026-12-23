"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  formatMonthYear,
  getCurrentMonthKey,
  shiftMonth,
} from "@/lib/date";

interface MonthSelectorProps {
  monthKey: string;
  onChange: (nextMonthKey: string) => void;
  compact?: boolean;
}

export function MonthSelector({
  monthKey,
  onChange,
  compact = false,
}: MonthSelectorProps) {
  const currentMonth = getCurrentMonthKey();
  const isCurrent = monthKey === currentMonth;

  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-1">
      <button
        type="button"
        onClick={() => onChange(shiftMonth(monthKey, -1))}
        aria-label="Previous month"
        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface-secondary)] hover:text-[var(--text-primary)] active:scale-[0.95] focus-visible:ring-2"
      >
        <ChevronLeft className="h-4 w-4" strokeWidth={2} />
      </button>

      <button
        type="button"
        onClick={() => !isCurrent && onChange(currentMonth)}
        title={isCurrent ? "Current month" : "Jump to current month"}
        className={`whitespace-nowrap rounded-full px-3 py-1 transition-apple ${
          compact ? "caption-3" : "body-5"
        } text-[var(--text-primary)] ${
          !isCurrent
            ? "hover:bg-[var(--bg-surface-secondary)] cursor-pointer"
            : "cursor-default"
        }`}
      >
        {formatMonthYear(monthKey)}
      </button>

      <button
        type="button"
        onClick={() => onChange(shiftMonth(monthKey, 1))}
        aria-label="Next month"
        className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface-secondary)] hover:text-[var(--text-primary)] active:scale-[0.95] focus-visible:ring-2"
      >
        <ChevronRight className="h-4 w-4" strokeWidth={2} />
      </button>
    </div>
  );
}
