"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = "max-w-lg",
}: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed top-0 right-0 left-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ height: "var(--app-height, 100%)" }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Backdrop */}
      <div
        className="animate-backdrop-enter fixed inset-0 touch-none bg-black/45 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet container */}
      <div
        className={`animate-sheet-enter relative z-10 flex max-h-[92%] w-full max-w-full ${maxWidthClass} flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-2xl`}
      >
        {/* iOS Drag Indicator */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[var(--border-strong)]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 pt-3 pb-3 sm:px-6 sm:pt-6">
          <div className="min-w-0">
            <h2 className="heading-6 text-[var(--text-primary)]">{title}</h2>
            {subtitle && (
              <p className="caption-2 mt-0.5 text-[var(--text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-secondary)] text-[var(--text-secondary)] transition-apple hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.96] focus-visible:ring-2"
          >
            <X className="h-4 w-4" strokeWidth={2} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y px-4 pb-4 sm:px-6">
          {children}
        </div>

        {/* Sticky Footer */}
        {footer && (
          <div className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pt-3 pb-safe sm:px-6 sm:pb-6">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
