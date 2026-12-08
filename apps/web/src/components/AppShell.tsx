import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

const NAV = [
  { href: "/", label: "Desk" },
  { href: "/operator", label: "Operator" },
  { href: "/r/demo", label: "Demo receipt" },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="desk-shell min-h-screen">
      <header className="desk-rail sticky top-0 z-40">
        <div className="desk-rail-inner mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <Image src="/icon.png" width={36} height={36} alt="" unoptimized />
            <span className="desk-brand font-display text-lg font-semibold tracking-tight text-[var(--ink)]">
              Resolution Desk
            </span>
          </Link>
          <nav aria-label="Primary" className="desk-app-nav flex items-center gap-1 sm:gap-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-2.5 py-1.5 font-mono text-[0.68rem] uppercase tracking-[0.14em] text-[var(--ink-muted)] transition-colors hover:text-[var(--cyan)] sm:px-3"
              >
                {item.label}
              </Link>
            ))}
            <span className="ml-2 hidden items-center gap-2 border border-[var(--line)] px-2.5 py-1 sm:inline-flex">
              <span className="desk-live-dot" aria-hidden />
              <span className="font-mono text-[0.65rem] uppercase tracking-[0.12em] text-[var(--ink-faint)]">
                verifier live
              </span>
            </span>
          </nav>
          <nav aria-label="Primary" className="desk-landing-nav">
            <Link href="/#how-we-solve-this">How we solve this</Link>
            <Link href="/operator">Open operator</Link>
          </nav>
        </div>
      </header>
      {children}
    </div>
  );
}
