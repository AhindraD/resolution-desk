"use client";

import { useState } from "react";
import Link from "next/link";

import { StatusChip } from "@/components/StatusChip";
import { buildDemoEnvelope } from "@/lib/demo-receipt";

type PublishState =
  | { status: "idle" }
  | { status: "progress" }
  | { status: "ready"; digest: string; path: string }
  | { status: "error"; message: string };

export default function OperatorPage() {
  const [comparison, setComparison] = useState<"MATCH" | "MISMATCH" | "PENDING">(
    "MATCH",
  );
  const [publish, setPublish] = useState<PublishState>({ status: "idle" });
  const preview = buildDemoEnvelope(comparison);

  async function onPublish() {
    setPublish({ status: "progress" });
    try {
      const response = await fetch("/api/receipts", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(preview),
      });
      const body = (await response.json()) as {
        ok: boolean;
        digest?: string;
        path?: string;
        error?: string;
      };
      if (!response.ok || !body.ok || !body.digest || !body.path) {
        setPublish({
          status: "error",
          message: body.error ?? `Publish failed (${response.status})`,
        });
        return;
      }
      setPublish({
        status: "ready",
        digest: body.digest,
        path: body.path,
      });
    } catch (error) {
      setPublish({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <main className="mx-auto max-w-4xl space-y-8 px-4 py-10 sm:px-6">
      <header className="space-y-3">
        <p className="desk-kicker">Operator console</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">
          Review & publish
        </h1>
        <p className="max-w-2xl text-[var(--ink-muted)]">
          Preview the golden{" "}
          <span className="font-mono text-[var(--ink)]">
            program_upgrade_in_window
          </span>{" "}
          receipt, choose settlement comparison semantics, then publish an
          immutable digest. Wallet signing for create/settle lands in the next
          slice.
        </p>
      </header>

      <section className="desk-panel space-y-4 p-5">
        <h2 className="font-display text-xl font-semibold">Settlement stance</h2>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["MATCH", "Evidence YES · settle YES"],
              ["MISMATCH", "Staged: evidence YES · settle NO"],
              ["PENDING", "Unsettled market"],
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
        {comparison === "MISMATCH" ? (
          <p
            role="status"
            className="border border-[var(--warn)]/40 bg-[var(--warn-dim)] px-3 py-2 font-mono text-xs text-[var(--warn)]"
          >
            Labeled staged contradiction — not a live archive failure.
          </p>
        ) : null}
      </section>

      <section className="desk-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold">Evidence preview</h2>
          <div className="flex flex-wrap gap-2">
            <StatusChip label={preview.receipt_core.evaluation.verdict} />
            {preview.settlement_observation ? (
              <StatusChip label={preview.settlement_observation.comparison} />
            ) : null}
          </div>
        </div>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="desk-kicker">Window</dt>
            <dd className="font-mono text-sm">
              ({preview.receipt_core.rule.window.start_slot},{" "}
              {preview.receipt_core.rule.window.end_slot}]
            </dd>
          </div>
          <div>
            <dt className="desk-kicker">Context slot</dt>
            <dd className="font-mono text-sm">
              {preview.receipt_core.evaluation.finalized_context_slot}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="desk-kicker">Receipt digest</dt>
            <dd className="desk-mono">{preview.receipt_hash}</dd>
          </div>
        </dl>
        <div className="desk-divider" />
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
        {comparison === "MISMATCH" ? (
          <p className="text-sm text-[var(--ink-muted)]">
            Settlement sits outside the receipt core digest, so a staged mismatch
            is served from a labeled demo route instead of overwriting the
            digest-keyed store.
          </p>
        ) : null}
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
    </main>
  );
}
