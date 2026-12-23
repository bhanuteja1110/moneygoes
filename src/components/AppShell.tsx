"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import type {
  AppTab,
  Transaction,
  TransactionFilters,
  TransactionType,
} from "@/types/finance";
import { useFinance } from "@/context/FinanceContext";
import { BottomNav } from "@/components/BottomNav";
import { TransactionSheet } from "@/components/TransactionSheet";
import { CategoryManagerSheet } from "@/components/CategoryManagerSheet";
import { RecurringManagerSheet } from "@/components/RecurringManagerSheet";
import { ToastBanner } from "@/components/ui/ToastBanner";
import { HomeScreen } from "@/components/screens/HomeScreen";
import { TransactionsScreen } from "@/components/screens/TransactionsScreen";
import { AnalyticsScreen } from "@/components/screens/AnalyticsScreen";
import { BudgetsScreen } from "@/components/screens/BudgetsScreen";
import { SettingsScreen } from "@/components/screens/SettingsScreen";
import { getMonthRange } from "@/lib/date";

const INITIAL_FILTERS: TransactionFilters = {
  search: "",
  type: "all",
  categoryId: "all",
  paymentMethod: "all",
  datePreset: "all",
  startDate: "",
  endDate: "",
};

function LoadingSkeleton() {
  return (
    <div className="space-y-6" aria-label="Loading dashboard">
      <div className="space-y-2">
        <div className="skeleton-bar h-4 w-36 rounded-lg" />
        <div className="skeleton-bar h-8 w-52 rounded-xl" />
      </div>
      <div className="surface-card rounded-3xl p-6 space-y-5">
        <div className="space-y-2">
          <div className="skeleton-bar h-4 w-28 rounded-lg" />
          <div className="skeleton-bar h-10 w-48 rounded-xl" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="skeleton-bar h-16 rounded-2xl" />
          <div className="skeleton-bar h-16 rounded-2xl" />
          <div className="skeleton-bar h-16 rounded-2xl" />
        </div>
      </div>
      <div className="surface-card rounded-3xl p-6 space-y-4">
        <div className="skeleton-bar h-5 w-40 rounded-lg" />
        <div className="skeleton-bar h-3 w-full rounded-full" />
        <div className="skeleton-bar h-4 w-32 rounded-lg" />
      </div>
    </div>
  );
}

export function AppShell() {
  const { isLoading, storageError, toast, dismissToast, reloadData } =
    useFinance();

  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [filters, setFilters] = useState<TransactionFilters>(INITIAL_FILTERS);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Transaction Add/Edit Sheet
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [defaultTxType, setDefaultTxType] = useState<TransactionType>("expense");

  // Organization Sheets
  const [categoriesSheetOpen, setCategoriesSheetOpen] = useState(false);
  const [recurringSheetOpen, setRecurringSheetOpen] = useState(false);

  const openAddTransaction = useCallback(
    (type: TransactionType = "expense") => {
      setEditingTx(null);
      setDefaultTxType(type);
      setTxSheetOpen(true);
    },
    []
  );

  const openEditTransaction = useCallback((tx: Transaction) => {
    setEditingTx(tx);
    setDefaultTxType(tx.type);
    setTxSheetOpen(true);
  }, []);

  const handleSelectCategoryFromHome = useCallback(
    (categoryId: string, monthKey: string) => {
      const { start, end } = getMonthRange(monthKey);
      setFilters({
        ...INITIAL_FILTERS,
        type: "expense",
        categoryId,
        datePreset: "custom",
        startDate: start,
        endDate: end,
      });
      setActiveTab("transactions");
    },
    []
  );

  // Scroll to top cleanly inside the locked native app viewport when switching tabs
  const handleSwitchTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    scrollContainerRef.current?.scrollTo({
      top: 0,
      behavior: "instant" as ScrollBehavior,
    });
  }, []);

  // Lock iOS Safari pinch-to-zoom, multi-touch gesture zoom, and standalone full-screen height
  useEffect(() => {
    const syncStandaloneHeight = () => {
      const nav = window.navigator as Navigator & { standalone?: boolean };
      const isStandalone =
        nav.standalone === true ||
        window.matchMedia("(display-mode: standalone)").matches;

      if (isStandalone) {
        const angle =
          typeof window.screen?.orientation?.angle === "number"
            ? window.screen.orientation.angle
            : 0;
        const isLandscape =
          Math.abs(angle) === 90 || window.innerWidth > window.screen.height * 0.85;
        const physicalH = isLandscape
          ? Math.min(window.screen.height, window.screen.width)
          : Math.max(window.screen.height, window.screen.width);
        const targetH = Math.max(window.innerHeight, physicalH);
        document.documentElement.style.setProperty("--app-height", `${targetH}px`);
      } else {
        document.documentElement.style.removeProperty("--app-height");
      }
    };

    syncStandaloneHeight();
    window.addEventListener("resize", syncStandaloneHeight);
    window.addEventListener("orientationchange", syncStandaloneHeight);

    const preventGesture = (e: Event) => {
      e.preventDefault();
    };
    const preventMultiTouchZoom = (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    };

    document.addEventListener("gesturestart", preventGesture, { passive: false });
    document.addEventListener("gesturechange", preventGesture, { passive: false });
    document.addEventListener("gestureend", preventGesture, { passive: false });
    document.addEventListener("touchmove", preventMultiTouchZoom, { passive: false });

    return () => {
      window.removeEventListener("resize", syncStandaloneHeight);
      window.removeEventListener("orientationchange", syncStandaloneHeight);
      document.removeEventListener("gesturestart", preventGesture);
      document.removeEventListener("gesturechange", preventGesture);
      document.removeEventListener("gestureend", preventGesture);
      document.removeEventListener("touchmove", preventMultiTouchZoom);
    };
  }, []);

  // Desktop keyboard shortcut: press "n" outside form inputs to quick-add transaction
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        txSheetOpen ||
        categoriesSheetOpen ||
        recurringSheetOpen ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key.toLowerCase() === "n") {
        e.preventDefault();
        openAddTransaction("expense");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    txSheetOpen,
    categoriesSheetOpen,
    recurringSheetOpen,
    openAddTransaction,
  ]);

  return (
    <div className="app-shell flex flex-col overflow-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <ToastBanner toast={toast} onDismiss={dismissToast} />

      <div
        ref={scrollContainerRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain touch-pan-y"
        style={{ WebkitOverflowScrolling: "touch" }}
      >
        <main
          id="main-content"
          className="mx-auto w-full max-w-xl px-safe pt-safe pb-nav-safe"
        >
          {isLoading ? (
            <LoadingSkeleton />
          ) : storageError ? (
            <section className="surface-card rounded-3xl p-6 text-center space-y-4">
              <h1 className="heading-6 text-[var(--text-primary)]">
                Storage unavailable
              </h1>
              <p className="body-6 text-[var(--text-secondary)]">
                {storageError}
              </p>
              <button
                type="button"
                onClick={() => void reloadData()}
                className="min-h-10 rounded-xl bg-[var(--accent-primary)] px-4 py-2 text-[var(--accent-ink)] button-sm"
              >
                Try again
              </button>
            </section>
          ) : (
            <>
              {activeTab === "home" && (
                <HomeScreen
                  onOpenAdd={openAddTransaction}
                  onEditTransaction={openEditTransaction}
                  onNavigateTab={handleSwitchTab}
                  onSelectCategoryFilter={handleSelectCategoryFromHome}
                />
              )}
              {activeTab === "transactions" && (
                <TransactionsScreen
                  filters={filters}
                  onFiltersChange={setFilters}
                  onResetFilters={() => setFilters(INITIAL_FILTERS)}
                  onEditTransaction={openEditTransaction}
                  onOpenAdd={openAddTransaction}
                  onOpenRecurringManager={() => setRecurringSheetOpen(true)}
                />
              )}
              {activeTab === "analytics" && (
                <AnalyticsScreen onOpenAdd={openAddTransaction} />
              )}
              {activeTab === "budgets" && <BudgetsScreen />}
              {activeTab === "settings" && (
                <SettingsScreen
                  onOpenCategories={() => setCategoriesSheetOpen(true)}
                  onOpenRecurring={() => setRecurringSheetOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      <BottomNav
        activeTab={activeTab}
        onSelectTab={handleSwitchTab}
        onAddTransaction={() => openAddTransaction("expense")}
      />

      <TransactionSheet
        open={txSheetOpen}
        onClose={() => {
          setTxSheetOpen(false);
          setEditingTx(null);
        }}
        editingTransaction={editingTx}
        defaultType={defaultTxType}
      />

      <CategoryManagerSheet
        open={categoriesSheetOpen}
        onClose={() => setCategoriesSheetOpen(false)}
      />

      <RecurringManagerSheet
        open={recurringSheetOpen}
        onClose={() => setRecurringSheetOpen(false)}
      />
    </div>
  );
}
