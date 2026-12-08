"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { Transaction } from "@solana/web3.js";
import Link from "next/link";
import { useState } from "react";

import { StatusChip } from "@/components/StatusChip";
import { buildDemoEnvelope } from "@/lib/demo-receipt";
import { base64ToBytes, type ReceiptEnvelopeV1, type RuleV1 } from "@resolution-desk/verifier";

type PublishState =
  | { status: "idle" }
  | { status: "progress" }
  | { status: "ready"; digest: string; path: string }
  | { status: "error"; message: string };

type TxState =
  | { status: "idle" }
  | { status: "progress"; step: string }
  | { status: "ready"; signature: string; marketAddress?: string }
  | { status: "error"; message: string };

export default function OperatorPage() {
  const { connection } = useConnection();
  const { publicKey, signTransaction, connected } = useWallet();

  const [comparison, setComparison] = useState<"MATCH" | "MISMATCH" | "PENDING">(
    "MATCH",
  );
  const [publish, setPublish] = useState<PublishState>({ status: "idle" });
  const [livePublish, setLivePublish] = useState<PublishState>({ status: "idle" });
  const [createState, setCreateState] = useState<TxState>({ status: "idle" });
  const [settleState, setSettleState] = useState<TxState>({ status: "idle" });
  const [evaluateState, setEvaluateState] = useState<
    | { status: "idle" }
    | { status: "progress" }
    | { status: "ready"; verdict: string; detail: string }
    | { status: "error"; message: string }
  >({ status: "idle" });

  const [resolver, setResolver] = useState("");
  const [targetProgram, setTargetProgram] = useState("");
  const [targetProgramdata, setTargetProgramdata] = useState("");
  const [marketId, setMarketId] = useState("1");
  const [startSlot, setStartSlot] = useState("200");
  const [endSlot, setEndSlot] = useState("300");
  const [anchoredRule, setAnchoredRule] = useState<RuleV1 | null>(null);
  const [liveReceipt, setLiveReceipt] = useState<ReceiptEnvelopeV1 | null>(null);
  const [ruleJson, setRuleJson] = useState("");
  const [anchorSignature, setAnchorSignature] = useState("");
  const [marketAddress, setMarketAddress] = useState("");
  const [settleOutcome, setSettleOutcome] = useState<"YES" | "NO">("YES");
  const [receiptHash, setReceiptHash] = useState("");

  const preview = buildDemoEnvelope(comparison);

  async function onPublish(envelope: ReceiptEnvelopeV1 = preview) {
    const update = envelope === liveReceipt ? setLivePublish : setPublish;
    update({ status: "progress" });
    try {
      const response = await fetch("/api/receipts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(envelope),
      });
      const body = (await response.json()) as {
        ok: boolean;
        digest?: string;
        path?: string;
        error?: string;
      };
      if (!response.ok || !body.ok || !body.digest || !body.path) {
        update({
          status: "error",
          message: body.error ?? `Publish failed (${response.status})`,
        });
        return;
      }
      update({
        status: "ready",
        digest: body.digest,
        path: body.path,
      });
      if (envelope === liveReceipt) setReceiptHash(body.digest);
    } catch (error) {
      update({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async function signAndSend(
    built: { transactionBase64: string; genesisHash: string; recentBlockhash: string; lastValidBlockHeight: number },
  ): Promise<string> {
    if (!signTransaction || !publicKey) {
      throw new Error("Connect an operator wallet first");
    }
    if (await connection.getGenesisHash() !== built.genesisHash) {
      throw new Error("Wallet RPC cluster differs from the transaction cluster");
    }
    const tx = Transaction.from(base64ToBytes(built.transactionBase64));
    const signed = await signTransaction(tx);
    const signature = await connection.sendRawTransaction(signed.serialize(), {
      skipPreflight: false,
      preflightCommitment: "confirmed",
    });
    const confirmation = await connection.confirmTransaction(
      {
        signature,
        blockhash: built.recentBlockhash,
        lastValidBlockHeight: built.lastValidBlockHeight,
      },
      "finalized",
    );
    if (confirmation.value.err) throw new Error("Transaction failed on chain");
    return signature;
  }

  async function onCreateMarket() {
    if (!publicKey) {
      setCreateState({ status: "error", message: "Connect a wallet first" });
      return;
    }
    setCreateState({ status: "progress", step: "Building unsigned create_market…" });
    try {
      const response = await fetch("/api/markets/create-tx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          operator: publicKey.toBase58(),
          resolver: resolver || publicKey.toBase58(),
          targetProgram,
          targetProgramdata,
          marketId,
          startSlot,
          endSlot,
        }),
      });
      const body = (await response.json()) as {
        ok: boolean;
        error?: string;
        code?: string;
        transactionBase64?: string;
        genesisHash?: string;
        recentBlockhash?: string;
        lastValidBlockHeight?: number;
        marketAddress?: string;
        rule?: RuleV1;
      };
      if (!response.ok || !body.ok || !body.transactionBase64 || !body.genesisHash || !body.recentBlockhash || body.lastValidBlockHeight === undefined) {
        setCreateState({
          status: "error",
          message: body.error ?? body.code ?? `create-tx failed (${response.status})`,
        });
        return;
      }
      setCreateState({ status: "progress", step: "Awaiting wallet signature…" });
      const signature = await signAndSend({
        transactionBase64: body.transactionBase64, genesisHash: body.genesisHash,
        recentBlockhash: body.recentBlockhash, lastValidBlockHeight: body.lastValidBlockHeight,
      });
      if (body.rule) {
        setAnchoredRule(body.rule);
        setRuleJson(JSON.stringify(body.rule, null, 2));
        setAnchorSignature(signature);
        setLiveReceipt(null);
      }
      if (body.marketAddress) {
        setMarketAddress(body.marketAddress);
      }
      setCreateState(
        body.marketAddress
          ? { status: "ready", signature, marketAddress: body.marketAddress }
          : { status: "ready", signature },
      );
    } catch (error) {
      setCreateState({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async function onSettle() {
    if (!publicKey) {
      setSettleState({ status: "error", message: "Connect a wallet first" });
      return;
    }
    setSettleState({ status: "progress", step: "Building unsigned settle…" });
    try {
      const response = await fetch("/api/markets/settle-tx", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          resolver: publicKey.toBase58(),
          market: marketAddress,
          outcome: settleOutcome,
          receiptHash,
        }),
      });
      const body = (await response.json()) as {
        ok: boolean;
        error?: string;
        code?: string;
        transactionBase64?: string;
        genesisHash?: string;
        recentBlockhash?: string;
        lastValidBlockHeight?: number;
      };
      if (!response.ok || !body.ok || !body.transactionBase64 || !body.genesisHash || !body.recentBlockhash || body.lastValidBlockHeight === undefined) {
        setSettleState({
          status: "error",
          message: body.error ?? body.code ?? `settle-tx failed (${response.status})`,
        });
        return;
      }
      setSettleState({ status: "progress", step: "Awaiting wallet signature…" });
      const signature = await signAndSend({
        transactionBase64: body.transactionBase64, genesisHash: body.genesisHash,
        recentBlockhash: body.recentBlockhash, lastValidBlockHeight: body.lastValidBlockHeight,
      });
      setSettleState({ status: "ready", signature });
    } catch (error) {
      setSettleState({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-3">
          <p className="desk-kicker">Operator console</p>
          <h1 className="font-display text-4xl font-semibold tracking-tight">
            Create · publish · settle
          </h1>
          <p className="max-w-2xl text-[var(--ink-muted)]">
            Server builds unsigned transactions. Your wallet signs locally.
            Visitors never see this provider — receipt routes stay wallet-free.
          </p>
        </div>
        <WalletMultiButton />
      </header>

      <section className="desk-panel space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">1. Anchor market</h2>
        <p className="text-sm text-[var(--ink-muted)]">
          Requires a configured server RPC (`SOLANA_RPC_URL`) and a live cluster
          with the Resolution Desk program + target Loader-v3 accounts.
          {connected && publicKey ? (
            <>
              {" "}
              Fee payer:{" "}
              <span className="font-mono text-[var(--cyan)]">
                {publicKey.toBase58()}
              </span>
            </>
          ) : (
            " Connect a wallet to continue."
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="desk-field sm:col-span-2">
            <label htmlFor="resolver">Resolver (defaults to connected wallet)</label>
            <input
              id="resolver"
              value={resolver}
              onChange={(e) => setResolver(e.target.value)}
              placeholder="base58 pubkey"
            />
          </div>
          <div className="desk-field sm:col-span-2">
            <label htmlFor="targetProgram">Target program</label>
            <input
              id="targetProgram"
              value={targetProgram}
              onChange={(e) => setTargetProgram(e.target.value)}
              placeholder="Loader-v3 program address"
            />
          </div>
          <div className="desk-field sm:col-span-2">
            <label htmlFor="targetProgramdata">Target ProgramData</label>
            <input
              id="targetProgramdata"
              value={targetProgramdata}
              onChange={(e) => setTargetProgramdata(e.target.value)}
              placeholder="linked ProgramData address"
            />
          </div>
          <div className="desk-field">
            <label htmlFor="marketId">Market id</label>
            <input
              id="marketId"
              value={marketId}
              onChange={(e) => setMarketId(e.target.value)}
            />
          </div>
          <div className="desk-field">
            <label htmlFor="startSlot">Opening slot S</label>
            <input
              id="startSlot"
              value={startSlot}
              onChange={(e) => setStartSlot(e.target.value)}
            />
          </div>
          <div className="desk-field">
            <label htmlFor="endSlot">Cutoff C</label>
            <input
              id="endSlot"
              value={endSlot}
              onChange={(e) => setEndSlot(e.target.value)}
            />
          </div>
        </div>
        <button
          type="button"
          className="desk-btn desk-btn-primary"
          disabled={createState.status === "progress"}
          onClick={() => void onCreateMarket()}
        >
          {createState.status === "progress"
            ? createState.step
            : "Build & sign create_market"}
        </button>
        {createState.status === "error" ? (
          <p role="alert" className="font-mono text-sm text-[var(--danger)]">
            {createState.message}
          </p>
        ) : null}
        {createState.status === "ready" ? (
          <p role="status" className="font-mono text-sm text-[var(--signal)]">
            Created · sig {createState.signature}
            {createState.marketAddress
              ? ` · market ${createState.marketAddress}`
              : ""}
          </p>
        ) : null}
      </section>

      <section className="desk-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Demo receipts</h2>
          <div className="flex flex-wrap gap-2">
            <StatusChip label={preview.receipt_core.evaluation.verdict} />
            {preview.settlement_observation ? (
              <StatusChip label={preview.settlement_observation.comparison} />
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["MATCH", "MATCH"],
              ["MISMATCH", "Staged MISMATCH"],
              ["PENDING", "PENDING"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`desk-btn ${
                comparison === value ? "desk-btn-primary" : "desk-btn-ghost"
              }`}
              onClick={() => {
                setComparison(value);
                setPublish({ status: "idle" });
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="desk-mono">{preview.receipt_hash}</p>
        <div className="flex flex-wrap gap-3">
          {comparison === "MISMATCH" ? (
            <Link href="/r/demo-mismatch" className="desk-btn desk-btn-primary">
              Open staged mismatch receipt
            </Link>
          ) : (
            <button
              type="button"
              className="desk-btn desk-btn-primary"
              disabled={publish.status === "progress"}
              onClick={() => void onPublish()}
            >
              {publish.status === "progress" ? "Publishing…" : "Publish receipt"}
            </button>
          )}
          <Link href="/r/demo" className="desk-btn desk-btn-ghost">
            Open demo receipt
          </Link>
        </div>
        {publish.status === "error" ? (
          <p
            role="alert"
            data-testid="publish-error"
            className="font-mono text-sm text-[var(--danger)]"
          >
            {publish.message}
          </p>
        ) : null}
        {publish.status === "ready" ? (
          <p
            role="status"
            data-testid="publish-result"
            className="font-mono text-sm text-[var(--signal)]"
          >
            Published{" "}
            <Link className="underline" href={publish.path}>
              {publish.path}
            </Link>
          </p>
        ) : null}
      </section>

      <section className="desk-panel space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">2. Evaluate and publish</h2>
        <p className="text-sm text-[var(--ink-muted)]">
          Keep the rule and creation signature to resume after the cutoff.
        </p>
        <div className="desk-field">
          <label htmlFor="ruleJson">Committed rule JSON</label>
          <textarea id="ruleJson" value={ruleJson} onChange={(e) => {
            setRuleJson(e.target.value); setAnchoredRule(null); setLiveReceipt(null);
          }} />
        </div>
        <div className="desk-field">
          <label htmlFor="anchorSignature">Finalized creation signature</label>
          <input id="anchorSignature" value={anchorSignature} onChange={(e) => {
            setAnchorSignature(e.target.value); setLiveReceipt(null);
          }} />
        </div>
        <button
          type="button"
          className="desk-btn desk-btn-ghost"
          disabled={evaluateState.status === "progress"}
          onClick={() => {
            void (async () => {
              setEvaluateState({ status: "progress" });
              setLivePublish({ status: "idle" });
              try {
                setLiveReceipt(null);
                const rule: unknown = anchoredRule ?? JSON.parse(ruleJson);
                const response = await fetch("/api/verify/evaluate", {
                  method: "POST",
                  headers: { "content-type": "application/json" },
                  body: JSON.stringify({ rule, anchorSignature: anchorSignature.trim() }),
                });
                const body = (await response.json()) as {
                  ok: boolean;
                  error?: string;
                  envelope?: ReceiptEnvelopeV1;
                  evaluation?: { verdict: string; checks: unknown[] };
                };
                if (!response.ok || !body.ok || !body.evaluation || !body.envelope) {
                  setEvaluateState({
                    status: "error",
                    message:
                      body.error ?? `evaluate failed (${response.status})`,
                  });
                  return;
                }
                setLiveReceipt(body.envelope);
                setMarketAddress(body.envelope.receipt_core.rule.market.address);
                setEvaluateState({
                  status: "ready",
                  verdict: body.evaluation.verdict,
                  detail: JSON.stringify(body.evaluation.checks),
                });
              } catch (error) {
                setEvaluateState({
                  status: "error",
                  message:
                    error instanceof Error ? error.message : String(error),
                });
              }
            })();
          }}
        >
          {evaluateState.status === "progress"
            ? "Evaluating…"
            : "Evaluate against RPC"}
        </button>
        {liveReceipt && liveReceipt.receipt_core.evaluation.verdict !== "PENDING" ? (
          <button type="button" className="desk-btn desk-btn-primary"
            disabled={livePublish.status === "progress"} onClick={() => void onPublish(liveReceipt)}>
            Publish live receipt
          </button>
        ) : null}
        {livePublish.status === "ready" ? (
          <p role="status">Published <Link className="underline" href={livePublish.path}>{livePublish.path}</Link></p>
        ) : null}
        {livePublish.status === "error" ? <p role="alert">{livePublish.message}</p> : null}
        {evaluateState.status === "error" ? (
          <p role="alert" className="font-mono text-sm text-[var(--danger)]">
            {evaluateState.message}
          </p>
        ) : null}
        {evaluateState.status === "ready" ? (
          <div className="space-y-2">
            <StatusChip label={evaluateState.verdict} />
            <p className="font-mono text-xs text-[var(--ink-muted)] break-all">
              {evaluateState.detail}
            </p>
          </div>
        ) : null}
      </section>

      <section className="desk-panel space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">3. Settle market</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="desk-field sm:col-span-2">
            <label htmlFor="marketAddress">Market PDA</label>
            <input
              id="marketAddress"
              value={marketAddress}
              onChange={(e) => setMarketAddress(e.target.value)}
              placeholder="filled after create, or paste"
            />
          </div>
          <div className="desk-field sm:col-span-2">
            <label htmlFor="receiptHashSettle">Receipt hash</label>
            <input
              id="receiptHashSettle"
              value={receiptHash}
              onChange={(e) => setReceiptHash(e.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["YES", "NO"] as const).map((outcome) => (
            <button
              key={outcome}
              type="button"
              className={`desk-btn ${
                settleOutcome === outcome ? "desk-btn-primary" : "desk-btn-ghost"
              }`}
              onClick={() => setSettleOutcome(outcome)}
            >
              Settle {outcome}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="desk-btn desk-btn-primary"
          disabled={settleState.status === "progress"}
          onClick={() => void onSettle()}
        >
          {settleState.status === "progress"
            ? settleState.step
            : "Build & sign settle"}
        </button>
        {settleState.status === "error" ? (
          <p role="alert" className="font-mono text-sm text-[var(--danger)]">
            {settleState.message}
          </p>
        ) : null}
        {settleState.status === "ready" ? (
          <p role="status" className="font-mono text-sm text-[var(--signal)]">
            Settled · sig {settleState.signature}
          </p>
        ) : null}
      </section>
    </main>
  );
}
