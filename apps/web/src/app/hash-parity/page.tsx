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
    return <p>Computing digests…</p>;
  }

  if (state.status === "error") {
    return <p role="alert">Hash parity error: {state.message}</p>;
  }

  return (
    <main>
      <h1>Hash parity</h1>
      <p data-testid="rule-hash">{state.ruleHash}</p>
      <p data-testid="receipt-hash">{state.receiptHash}</p>
      <p data-testid="expected-rule-hash">{golden.rule_hash}</p>
      <p data-testid="expected-receipt-hash">{golden.receipt_hash}</p>
    </main>
  );
}
