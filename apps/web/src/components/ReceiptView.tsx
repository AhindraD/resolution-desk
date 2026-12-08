"use client";

import {
  type ReceiptEnvelopeV1,
  hashReceiptCore,
  hashRule,
} from "@resolution-desk/verifier";
import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";
import { useEffect, useState } from "react";

import { LiveSettlementPanel } from "./LiveSettlementPanel";
import { StatusChip } from "./StatusChip";

type ReceiptViewProps = {
  id: string;
  envelope: ReceiptEnvelopeV1;
  staged?: boolean;
  stagedLabel?: string;
};

type RecomputeState =
  | { status: "progress" }
  | {
      status: "ready";
      ruleHash: string;
      receiptHash: string;
      ruleMatch: boolean;
      receiptMatch: boolean;
    }
  | { status: "error"; message: string };

function shortAddr(value: string, size = 4): string {
  if (value.length <= size * 2 + 1) {
    return value;
  }
  return `${value.slice(0, size)}…${value.slice(-size)}`;
}

export function ReceiptView({
  id,
  envelope,
  staged = false,
  stagedLabel,
}: ReceiptViewProps) {
  const { receipt_core: core } = envelope;
  const isDemo = envelope.receipt_hash === golden.receipt_hash;
  const settlement = isDemo ? envelope.settlement_observation : undefined;
  const [recompute, setRecompute] = useState<RecomputeState>({
    status: "progress",
  });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const ruleHash = await hashRule(core.rule);
        const receiptHash = await hashReceiptCore(core);
        if (!cancelled) {
          setRecompute({
            status: "ready",
            ruleHash,
            receiptHash,
            ruleMatch: ruleHash === core.rule_hash,
            receiptMatch: receiptHash === envelope.receipt_hash,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setRecompute({
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [core, envelope.receipt_hash]);

  async function copyShareLink() {
    const url = `${window.location.origin}/r/${id}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header className="space-y-4">
        <p className="desk-kicker">Public receipt · wallet-free</p>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="font-display text-4xl font-semibold tracking-tight">
            Settlement receipt
          </h1>
          <button
            type="button"
            className="desk-btn desk-btn-ghost"
            onClick={() => void copyShareLink()}
          >
            {copied ? "Copied" : "Copy share link"}
          </button>
        </div>
        {isDemo && !staged ? <StatusChip label="Synthetic demo receipt" tone="warn" /> : null}
        {staged ? (
          <p
            role="status"
            className="border border-[var(--warn)]/40 bg-[var(--warn-dim)] px-3 py-2 font-mono text-xs text-[var(--warn)]"
          >
            {stagedLabel ?? "Staged demo contradiction"}
          </p>
        ) : null}
      </header>

      <section className="desk-panel space-y-4 p-5" aria-labelledby="verdict-heading">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="verdict-heading" className="font-display text-xl font-semibold">
            Verdict
          </h2>
          <StatusChip label={core.evaluation.verdict} />
        </div>
        <p className="text-sm text-[var(--ink-muted)]">
          Finalized context slot{" "}
          <span className="font-mono text-[var(--ink)]">
            {core.evaluation.finalized_context_slot}
          </span>
          {" · "}
          verifier {core.verifier_version}
        </p>
        {settlement ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-4">
            <span className="desk-kicker">Settlement comparison</span>
            <StatusChip label={settlement.comparison} />
            {settlement.outcome ? (
              <StatusChip label={`resolver ${settlement.outcome}`} tone={settlement.outcome === "YES" ? "yes" : "no"} />
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="desk-panel space-y-3 p-5" aria-labelledby="rule-heading">
        <h2 id="rule-heading" className="font-display text-xl font-semibold">
          Rule
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="desk-kicker">Market type</dt>
            <dd className="font-mono text-sm">{core.rule.market_type}</dd>
          </div>
          <div>
            <dt className="desk-kicker">Cluster</dt>
            <dd className="font-mono text-sm">{core.rule.network.cluster}</dd>
          </div>
          <div>
            <dt className="desk-kicker">Window</dt>
            <dd className="font-mono text-sm">
              ({core.rule.window.start_slot}, {core.rule.window.end_slot}]
            </dd>
          </div>
          <div>
            <dt className="desk-kicker">Target program</dt>
            <dd className="desk-mono" title={core.rule.target.program}>
              {shortAddr(core.rule.target.program, 6)}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="desk-kicker">Creation transaction · slot {core.anchor.slot}</dt>
            <dd className="desk-mono">{core.anchor.signature}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="desk-kicker">Rule hash</dt>
            <dd className="desk-mono">{core.rule_hash}</dd>
          </div>
        </dl>
      </section>

      <section className="desk-panel space-y-3 p-5" aria-labelledby="why-heading">
        <h2 id="why-heading" className="font-display text-xl font-semibold">
          Why
        </h2>
        <ul className="space-y-3">
          {core.evaluation.checks.map((check) => (
            <li
              key={`${check.id}-${check.reason}`}
              className="border border-[var(--line)] px-3 py-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm text-[var(--ink)]">
                  {check.id}
                </span>
                <StatusChip label={check.status} tone={check.status} />
              </div>
              <p className="mt-2 font-mono text-xs text-[var(--ink-muted)]">
                {check.reason}
              </p>
              {check.references.length > 0 ? (
                <ul className="mt-2 space-y-1">
                  {check.references.map((ref) => (
                    <li key={`${ref.kind}-${ref.value}`} className="desk-mono text-[0.72rem]">
                      {ref.kind}
                      {ref.slot ? ` @ ${ref.slot}` : ""}: {ref.value}
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
        {core.evaluation.coverage_gaps.length > 0 ? (
          <div className="border border-[var(--warn)]/30 bg-[var(--warn-dim)] px-3 py-2">
            <p className="desk-kicker text-[var(--warn)]">Coverage gaps</p>
            {core.evaluation.coverage_gaps.map((gap) => (
              <p
                key={`${gap.start_slot}-${gap.end_slot}-${gap.reason}`}
                className="mt-1 font-mono text-xs text-[var(--warn)]"
              >
                [{gap.start_slot}, {gap.end_slot}] · {gap.reason}
              </p>
            ))}
          </div>
        ) : null}
      </section>

      {!isDemo && recompute.status === "ready" && recompute.ruleMatch && recompute.receiptMatch ? (
        <LiveSettlementPanel core={core} publishedReceiptHash={envelope.receipt_hash} />
      ) : null}

      <section className="desk-panel space-y-3 p-5" aria-labelledby="recompute-heading">
        <h2 id="recompute-heading" className="font-display text-xl font-semibold">
          Independent recompute
        </h2>
        {recompute.status === "progress" ? (
          <p className="font-mono text-sm text-[var(--ink-muted)]">
            Hashing rule and receipt core in-browser…
          </p>
        ) : null}
        {recompute.status === "error" ? (
          <p role="alert" className="font-mono text-sm text-[var(--danger)]">
            {recompute.message}
          </p>
        ) : null}
        {recompute.status === "ready" ? (
          <dl className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <dt className="desk-kicker">Rule digest</dt>
              <StatusChip
                label={recompute.ruleMatch ? "MATCH" : "MISMATCH"}
                tone={recompute.ruleMatch ? "match" : "mismatch"}
              />
              <dd className="desk-mono w-full">{recompute.ruleHash}</dd>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <dt className="desk-kicker">Receipt digest</dt>
              <StatusChip
                label={recompute.receiptMatch ? "MATCH" : "MISMATCH"}
                tone={recompute.receiptMatch ? "match" : "mismatch"}
              />
              <dd className="desk-mono w-full">{recompute.receiptHash}</dd>
            </div>
          </dl>
        ) : null}
      </section>
    </main>
  );
}
