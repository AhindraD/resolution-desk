import {
  VERIFIER_VERSION,
  describeWindowPolicy,
} from "@resolution-desk/verifier";
import Link from "next/link";

import { StatusChip } from "../components/StatusChip";

export default function HomePage() {
  return (
    <main className="relative overflow-hidden">
      <div className="desk-hero-scan" aria-hidden />
      <section className="mx-auto flex min-h-[calc(100vh-3.5rem)] max-w-6xl flex-col justify-center gap-10 px-4 py-16 sm:px-6">
        <div className="max-w-3xl space-y-6">
          <p className="desk-kicker">Solana · prediction integrity</p>
          <h1 className="font-display text-5xl leading-[0.95] font-semibold tracking-tight text-[var(--ink)] sm:text-7xl">
            Resolution
            <span className="block text-[var(--signal)]">Desk</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-[var(--ink-muted)]">
            Commit the rule before the window. Derive the verdict from finalized
            Loader-v3 evidence. Publish a receipt anyone can recompute — then
            show whether settlement{" "}
            <span className="text-[var(--ink)]">matches</span> or{" "}
            <span className="text-[var(--danger)]">mismatches</span>.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/operator" className="desk-btn desk-btn-primary">
              Open operator
            </Link>
            <Link href="/r/demo" className="desk-btn desk-btn-ghost">
              Inspect demo receipt
            </Link>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="desk-panel p-4">
            <p className="desk-kicker mb-2">Signal stack</p>
            <div className="flex flex-wrap gap-2">
              <StatusChip label="YES" tone="yes" />
              <StatusChip label="MATCH" tone="match" />
              <StatusChip label="PENDING" tone="pending" />
              <StatusChip label="MISMATCH" tone="mismatch" />
              <StatusChip label="INCONCLUSIVE" tone="inconclusive" />
            </div>
          </div>
          <div className="desk-panel p-4">
            <p className="desk-kicker mb-2">Verifier</p>
            <p className="font-mono text-sm text-[var(--cyan)]">
              v{VERIFIER_VERSION}
            </p>
            <p className="mt-2 text-sm text-[var(--ink-muted)]">
              {describeWindowPolicy()}
            </p>
          </div>
          <div className="desk-panel p-4">
            <p className="desk-kicker mb-2">Visitor path</p>
            <p className="text-sm text-[var(--ink-muted)]">
              No wallet. Open{" "}
              <span className="font-mono text-[var(--ink)]">/r/[id]</span>,
              re-run checks, compare settlement authority to evidence.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
