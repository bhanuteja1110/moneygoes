"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import type { ToastMessage } from "@/context/FinanceContext";

export function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;

  const Icon =
    toast.tone === "success"
      ? CheckCircle2
      : toast.tone === "error"
      ? AlertCircle
      : Info;

  const iconColor =
    toast.tone === "success"
      ? "text-[var(--semantic-income)]"
      : toast.tone === "error"
      ? "text-[var(--semantic-expense)]"
      : "text-[var(--text-secondary)]";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed top-4 left-1/2 z-[70] w-[calc(100%-32px)] max-w-sm -translate-x-1/2 pt-[env(safe-area-inset-top)]"
    >
      <div className="pointer-events-auto animate-dialog-enter flex items-center gap-3 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] px-4 py-3 shadow-lg">
        <Icon className={`h-4 w-4 shrink-0 ${iconColor}`} strokeWidth={2} />
        <p className="body-5 flex-1 text-[var(--text-primary)]">
          {toast.message}
        </p>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-apple hover:bg-[var(--bg-surface-secondary)] hover:text-[var(--text-primary)]"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}
