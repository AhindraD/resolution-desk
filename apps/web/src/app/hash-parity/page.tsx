"use client";

import { hashReceiptCore, hashRule } from "@resolution-desk/verifier";
import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";
import { useEffect, useState } from "react";

type ParityState =
  | { status: "loading" }
  | { status: "ready"; ruleHash: string; receiptHash: string }
  | { status: "error"; message: string };

export default function HashParityPage() {
  const [state, setState] = useState<ParityState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const ruleHash = await hashRule(golden.rule);
        const receiptHash = await hashReceiptCore(golden.receipt_core);
        if (!cancelled) {
          setState({ status: "ready", ruleHash, receiptHash });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            status: "error",
            message: error instanceof Error ? error.message : String(error),
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  if (state.status === "loading") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="font-mono text-sm text-[var(--ink-muted)]">
          Computing digests…
        </p>
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p role="alert" className="font-mono text-sm text-[var(--danger)]">
          Hash parity error: {state.message}
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-16 sm:px-6">
      <p className="desk-kicker">Internal</p>
      <h1 className="font-display text-3xl font-semibold">Hash parity</h1>
      <p data-testid="rule-hash" className="desk-mono">
        {state.ruleHash}
      </p>
      <p data-testid="receipt-hash" className="desk-mono">
        {state.receiptHash}
      </p>
      <p data-testid="expected-rule-hash" className="desk-mono">
        {golden.rule_hash}
      </p>
      <p data-testid="expected-receipt-hash" className="desk-mono">
        {golden.receipt_hash}
      </p>
    </main>
  );
}
