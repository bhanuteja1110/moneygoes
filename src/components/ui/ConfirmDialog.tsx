"use client";

import React, { useEffect } from "react";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  busy?: boolean;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive = false,
  onConfirm,
  onCancel,
  busy = false,
}: ConfirmDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
    >
      <div
        className="animate-backdrop-enter fixed inset-0 bg-black/50 backdrop-blur-sm"
        onClick={() => !busy && onCancel()}
        aria-hidden="true"
      />
      <div className="animate-dialog-enter relative z-10 max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] p-5 min-[390px]:p-6 shadow-2xl">
        <h3
          id="confirm-dialog-title"
          className="heading-6 text-[var(--text-primary)] mb-2"
        >
          {title}
        </h3>
        <p
          id="confirm-dialog-desc"
          className="body-6 text-[var(--text-secondary)] mb-6"
        >
          {description}
        </p>
        <div className="flex flex-wrap items-stretch gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="flex-1 min-h-10 rounded-xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)] px-3 py-2 text-[var(--text-primary)] button-sm transition-apple hover:bg-[var(--bg-surface-hover)] active:scale-[0.98] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`flex-1 min-h-10 rounded-xl px-3 py-2 button-sm transition-apple active:scale-[0.98] disabled:opacity-50 ${
              destructive
                ? "bg-[var(--semantic-expense)] text-white hover:opacity-90"
                : "bg-[var(--accent-primary)] text-[var(--accent-ink)] hover:opacity-90"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
