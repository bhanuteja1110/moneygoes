"use client";

import React from "react";

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="surface-card flex flex-col items-center justify-center rounded-3xl px-6 py-10 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
        {icon}
      </div>
      <h3 className="title-3 text-[var(--text-primary)] mb-1">{title}</h3>
      <p className="body-6 max-w-xs text-[var(--text-secondary)]">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 min-h-10 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-sm transition-apple hover:opacity-90 active:scale-[0.98] focus-visible:ring-2"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
