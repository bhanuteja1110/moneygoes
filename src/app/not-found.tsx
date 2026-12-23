import Link from "next/link";
import { ArrowLeft, Wallet } from "lucide-react";

export default function NotFound() {
  return (
    <main
      id="main-content"
      className="flex h-[100dvh] w-full items-center justify-center overflow-y-auto px-4 py-12"
    >
      <section className="surface-card w-full max-w-md rounded-3xl p-8 text-center">
        <div className="mx-auto mb-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-surface-secondary)] border border-[var(--border-subtle)]">
          <Wallet className="h-6 w-6 text-[var(--text-primary)]" strokeWidth={1.75} />
        </div>
        <p className="caption-3 text-[var(--text-tertiary)] uppercase tracking-wider mb-2">
          404
        </p>
        <h1 className="heading-5 text-[var(--text-primary)] mb-3">
          Page not found
        </h1>
        <p className="body-6 text-[var(--text-secondary)] mb-6">
          The page you are looking for does not exist in MoneyGoes. Return to your dashboard to view your finances.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] px-4 py-3 text-[var(--accent-ink)] button-sm transition-apple active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.85} />
          Back to dashboard
        </Link>
      </section>
    </main>
  );
}
