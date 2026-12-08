"use client";

import { type ReceiptCoreV1 } from "@resolution-desk/verifier";
import { useState } from "react";

import { type RpcObservation } from "@/lib/desk/json-rpc-reader";
import { recomputeReceiptEvidence } from "@/lib/desk/verification-observations";
import { StatusChip } from "./StatusChip";

type LiveSettlementPanelProps = {
  core: ReceiptCoreV1;
  publishedReceiptHash: string;
};

type MarketPayload = {
  ok: boolean;
  error?: string;
  code?: string;
  observations?: RpcObservation[];
  market?: {
    resolver: string;
    settlement:
      | { status: "open" }
      | {
          status: "settled";
          outcome: "YES" | "NO";
          receipt_hash: string;
          settlement_slot: string;
        };
  };
};

type LiveState =
  | { status: "idle" }
  | { status: "progress" }
  | { status: "error"; message: string; code?: string }
  | {
      status: "ready";
      comparison: "MATCH" | "MISMATCH" | "PENDING" | "UNVERIFIABLE";
      resolver: string;
      recheck: ReceiptCoreV1["evaluation"];
      outcome?: "YES" | "NO";
      onChainReceiptHash?: string;
      receiptHashMatch?: boolean;
      settlementSlot?: string;
    };

function compare(
  recheck: ReceiptCoreV1["evaluation"],
  market: NonNullable<MarketPayload["market"]>,
  publishedReceiptHash: string,
): LiveState {
  const evidenceVerdict = recheck.verdict;
  if (market.settlement.status === "open") {
    return {
      status: "ready",
      comparison: "PENDING",
      resolver: market.resolver,
      recheck,
    };
  }

  const outcome = market.settlement.outcome;
  const onChainReceiptHash = market.settlement.receipt_hash;
  const receiptHashMatch =
    onChainReceiptHash.toLowerCase() === publishedReceiptHash.toLowerCase();

  if (!receiptHashMatch || (evidenceVerdict !== "YES" && evidenceVerdict !== "NO")) {
    return {
      status: "ready",
      comparison: "UNVERIFIABLE",
      resolver: market.resolver,
      recheck,
      outcome,
      onChainReceiptHash,
      receiptHashMatch,
      settlementSlot: market.settlement.settlement_slot,
    };
  }

  return {
    status: "ready",
    comparison: evidenceVerdict === outcome ? "MATCH" : "MISMATCH",
    resolver: market.resolver,
    recheck,
    outcome,
    onChainReceiptHash,
    receiptHashMatch,
    settlementSlot: market.settlement.settlement_slot,
  };
}

export function LiveSettlementPanel({
  core,
  publishedReceiptHash,
}: LiveSettlementPanelProps) {
  const [state, setState] = useState<LiveState>({ status: "idle" });
  const marketAddress = core.rule.market.address;

  async function recheck() {
    setState({ status: "progress" });
    try {
      const response = await fetch("/api/verify/evaluate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ rule: core.rule, anchorSignature: core.anchor.signature, includeObservations: true }),
      });
      const body = (await response.json()) as MarketPayload;
      if (!response.ok || !body.ok || !body.observations) {
        setState({ status: "error", message: body.error ?? "Finalized evidence is unavailable" });
        return;
      }
      const observed = await recomputeReceiptEvidence(core, body.observations);
      setState(compare(observed.evaluation, observed.market, publishedReceiptHash));
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : "Verification request failed. Retry shortly." });
    }
  }

  return (
    <section className="desk-panel space-y-3 p-5" aria-labelledby="live-settle-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="live-settle-heading" className="font-display text-xl font-semibold">
          Finalized evidence and settlement
        </h2>
        {state.status === "ready" || state.status === "error" ? (
          <StatusChip label={state.status === "ready" ? state.comparison : "UNVERIFIABLE"} />
        ) : null}
      </div>
      <p className="desk-mono text-[0.72rem]">{marketAddress}</p>

      <button type="button" className="desk-btn desk-btn-ghost"
        disabled={state.status === "progress"} onClick={() => void recheck()}>
        {state.status === "error" ? "Retry verification" : "Recheck finalized evidence"}
      </button>

      {state.status === "progress" ? (
        <p className="font-mono text-sm text-[var(--ink-muted)]">
          Fetching and checking finalized evidence…
        </p>
      ) : null}

      {state.status === "error" ? (
        <p role="alert" className="font-mono text-sm text-[var(--danger)]">
          {state.code ? `${state.code}: ` : ""}
          {state.message}
        </p>
      ) : null}

      {state.status === "ready" ? (
        <dl className="grid gap-3 sm:grid-cols-2" aria-live="polite">
          <div>
            <dt className="desk-kicker">Rechecked evidence</dt>
            <dd>{state.recheck.verdict} at finalized slot {state.recheck.finalized_context_slot}</dd>
            <dd>Published verdict {core.evaluation.verdict}</dd>
            {state.recheck.checks.filter((check) => check.status === "unknown").map((check) => (
              <dd key={check.id}>{check.reason}</dd>
            ))}
          </div>
          <div>
            <dt className="desk-kicker">Resolver authority</dt>
            <dd className="desk-mono text-[0.72rem]">{state.resolver}</dd>
          </div>
          {state.outcome ? (
            <div>
              <dt className="desk-kicker">On-chain outcome</dt>
              <dd>
                <StatusChip
                  label={state.outcome}
                  tone={state.outcome === "YES" ? "yes" : "no"}
                />
              </dd>
            </div>
          ) : (
            <div>
              <dt className="desk-kicker">On-chain outcome</dt>
              <dd className="text-sm text-[var(--ink-muted)]">Unsettled</dd>
            </div>
          )}
          {state.settlementSlot ? (
            <div>
              <dt className="desk-kicker">Settlement slot</dt>
              <dd className="font-mono text-sm">{state.settlementSlot}</dd>
            </div>
          ) : null}
          {state.onChainReceiptHash ? (
            <div className="sm:col-span-2">
              <dt className="desk-kicker">On-chain receipt hash</dt>
              <dd className="flex flex-wrap items-center gap-2">
                <StatusChip
                  label={
                    state.receiptHashMatch
                      ? "receipt digest MATCH"
                      : "receipt digest MISMATCH"
                  }
                  tone={state.receiptHashMatch ? "match" : "mismatch"}
                />
                <span className="desk-mono w-full">{state.onChainReceiptHash}</span>
              </dd>
            </div>
          ) : null}
        </dl>
      ) : null}
    </section>
  );
}
