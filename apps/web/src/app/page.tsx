import {
  VERIFIER_VERSION,
  describeWindowPolicy,
} from "@resolution-desk/verifier";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-5xl leading-none font-semibold tracking-tight text-[var(--ink)] sm:text-6xl">
        Resolution Desk
      </h1>
      <p className="max-w-2xl text-lg leading-relaxed text-[var(--ink)]/80">
        Independently check Solana prediction-market outcomes against finalized
        evidence, then compare settlement without needing a visitor wallet.
      </p>
      <p className="text-sm text-[var(--ink)]/70">
        Verifier {VERIFIER_VERSION}: {describeWindowPolicy()}.
      </p>
      <div className="flex flex-wrap gap-4 text-sm">
        <a
          className="rounded-md bg-[var(--accent)] px-4 py-2 font-medium text-white"
          href="/api/health"
        >
          Health check
        </a>
        <a
          className="rounded-md border border-[var(--line)] bg-[var(--panel)] px-4 py-2 font-medium text-[var(--ink)]"
          href="/api/verify"
        >
          Verify (RPC required)
        </a>
      </div>
    </main>
  );
}
