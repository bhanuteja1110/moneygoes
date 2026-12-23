"use client";

import React from "react";
import {
  ArrowLeftRight,
  BarChart3,
  Home,
  Plus,
  Settings,
  Target,
} from "lucide-react";
import type { AppTab } from "@/types/finance";

interface BottomNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onAddTransaction: () => void;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}[] = [
  { id: "home", label: "Home", Icon: Home },
  { id: "transactions", label: "Transactions", Icon: ArrowLeftRight },
  { id: "analytics", label: "Analytics", Icon: BarChart3 },
  { id: "budgets", label: "Budgets", Icon: Target },
  { id: "settings", label: "Settings", Icon: Settings },
];

export function BottomNav({
  activeTab,
  onSelectTab,
  onAddTransaction,
}: BottomNavProps) {
  return (
    <>
      {/* Always-accessible Floating Add Transaction Button */}
      <div className="pointer-events-none fixed inset-x-0 bottom-fab-safe z-30 mx-auto flex max-w-xl justify-end px-safe">
        <button
          type="button"
          onClick={onAddTransaction}
          aria-label="Add transaction"
          className="pointer-events-auto flex h-14 items-center gap-2 rounded-full bg-[var(--accent-primary)] px-5 text-[var(--accent-ink)] shadow-lg border border-[var(--border-strong)] transition-apple hover:opacity-92 active:scale-[0.96] focus-visible:ring-2"
        >
          <Plus className="h-5 w-5" strokeWidth={2.4} />
          <span className="button-sm hidden sm:inline">Add</span>
        </button>
      </div>

      {/* Apple iOS Translucent Bottom Tab Bar anchored to live visible bottom edge */}
      <nav
        aria-label="Main navigation"
        className="fixed inset-x-0 bottom-0 z-30 w-full border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 backdrop-blur-xl pb-safe"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 px-nav-safe pt-1.5">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition-apple active:scale-[0.95] focus-visible:ring-2 ${
                  active
                    ? "text-[var(--text-primary)]"
                    : "text-[var(--text-tertiary)] hover:text-[var(--text-secondary)]"
                }`}
              >
                <span
                  className={`flex h-7 w-10 min-[375px]:w-12 items-center justify-center rounded-full transition-apple ${
                    active ? "bg-[var(--bg-surface-secondary)]" : "bg-transparent"
                  }`}
                >
                  <Icon
                    className="h-5 w-5 shrink-0"
                    strokeWidth={active ? 2.2 : 1.7}
                  />
                </span>
                <span
                  className={`max-w-full truncate tracking-tight min-[375px]:tracking-normal ${
                    active
                      ? "caption-3 text-[var(--text-primary)]"
                      : "caption-5 text-[var(--text-tertiary)]"
                  }`}
                >
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
