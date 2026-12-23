"use client";

import React from "react";
import type { BudgetStatus } from "@/lib/analytics";

export function ProgressBar({
  percent,
  status = "ok",
  heightClass = "h-2",
  label,
}: {
  percent: number;
  status?: BudgetStatus;
  heightClass?: string;
  label?: string;
}) {
  const clamped = Math.min(100, Math.max(0, percent));
  const scale = clamped / 100;

  const fillClass =
    status === "exceeded"
      ? "bg-[var(--semantic-expense)]"
      : status === "warning"
      ? "bg-[var(--semantic-warning)]"
      : status === "inactive"
      ? "bg-[var(--text-tertiary)]"
      : "bg-[var(--accent-primary)]";

  return (
    <div
      role="progressbar"
      aria-label={label ?? "Progress"}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`w-full overflow-hidden rounded-full bg-[var(--bg-surface-secondary)] ${heightClass}`}
    >
      <div
        className={`h-full w-full origin-left rounded-full ${fillClass} transition-sheet`}
        style={{ transform: `scaleX(${scale})` }}
      />
    </div>
  );
}
