"use client";

import { useEffect, useState } from "react";

import { StatusChip } from "./StatusChip";

type LiveSettlementPanelProps = {
  marketAddress: string;
  evidenceVerdict: string;
  publishedReceiptHash: string;
};

type MarketPayload = {
  ok: boolean;
  error?: string;
  code?: string;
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
  | { status: "progress" }
  | { status: "error"; message: string; code?: string }
  | {
      status: "ready";
      comparison: "MATCH" | "MISMATCH" | "PENDING" | "UNVERIFIABLE";
      resolver: string;
      outcome?: "YES" | "NO";
      onChainReceiptHash?: string;
      receiptHashMatch?: boolean;
      settlementSlot?: string;
    };

function compare(
  evidenceVerdict: string,
  market: NonNullable<MarketPayload["market"]>,
  publishedReceiptHash: string,
): LiveState {
  if (market.settlement.status === "open") {
    return {
      status: "ready",
      comparison: "PENDING",
      resolver: market.resolver,
    };
  }

  const outcome = market.settlement.outcome;
  const onChainReceiptHash = market.settlement.receipt_hash;
  const receiptHashMatch =
    onChainReceiptHash.toLowerCase() === publishedReceiptHash.toLowerCase();

  if (evidenceVerdict !== "YES" && evidenceVerdict !== "NO") {
    return {
      status: "ready",
      comparison: "UNVERIFIABLE",
      resolver: market.resolver,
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
    outcome,
    onChainReceiptHash,
    receiptHashMatch,
    settlementSlot: market.settlement.settlement_slot,
  };
}

export function LiveSettlementPanel({
  marketAddress,
  evidenceVerdict,
  publishedReceiptHash,
}: LiveSettlementPanelProps) {
  const [state, setState] = useState<LiveState>({ status: "progress" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`/api/markets/${marketAddress}`);
        const body = (await response.json()) as MarketPayload;
        if (cancelled) return;
        if (!response.ok || !body.ok || !body.market) {
          setState(
            body.code
              ? {
                  status: "error",
                  message:
                    body.error ?? `Market read failed (${response.status})`,
                  code: body.code,
                }
              : {
                  status: "error",
                  message:
                    body.error ?? `Market read failed (${response.status})`,
                },
          );
          return;
        }
        setState(compare(evidenceVerdict, body.market, publishedReceiptHash));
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
  }, [marketAddress, evidenceVerdict, publishedReceiptHash]);

  return (
    <section className="desk-panel space-y-3 p-5" aria-labelledby="live-settle-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="live-settle-heading" className="font-display text-xl font-semibold">
          Live settlement (chain)
        </h2>
        {state.status === "ready" ? (
          <StatusChip label={state.comparison} />
        ) : null}
      </div>
      <p className="desk-mono text-[0.72rem]">{marketAddress}</p>

      {state.status === "progress" ? (
        <p className="font-mono text-sm text-[var(--ink-muted)]">
          Reading Market PDA…
        </p>
      ) : null}

      {state.status === "error" ? (
        <p role="alert" className="font-mono text-sm text-[var(--danger)]">
          {state.code ? `${state.code}: ` : ""}
          {state.message}
        </p>
      ) : null}

      {state.status === "ready" ? (
        <dl className="grid gap-3 sm:grid-cols-2">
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
