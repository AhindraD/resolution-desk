"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";

import styles from "./proof-explorer.module.css";

const checks = [
  { id: "rule", title: "The rule came first", label: "Rule commitment" },
  { id: "evidence", title: "The upgrade was in bounds", label: "Finalized evidence" },
  { id: "settlement", title: "The resolver records an outcome", label: "Settlement comparison" },
] as const;

type ProofExplorerProps = {
  anchor: string;
  opening: string;
  cutoff: string;
  upgrade: string | undefined;
  verdict: string;
  matchingOutcome: string | undefined;
  stagedOutcome: string | undefined;
};

export function ProofExplorer({ anchor, opening, cutoff, upgrade, verdict, matchingOutcome, stagedOutcome }: ProofExplorerProps) {
  const [scenario, setScenario] = useState<"match" | "mismatch">("match");
  const [check, setCheck] = useState<(typeof checks)[number]["id"]>("settlement");
  const agrees = scenario === "match";
  const outcome = (agrees ? matchingOutcome : stagedOutcome) ?? "Unavailable";
  const span = BigInt(cutoff) - BigInt(anchor);
  const position = (slot: string) => Number((BigInt(slot) - BigInt(anchor)) * 10_000n / span) / 100;
  const markers = [
    { id: "anchor", title: "Rule anchored", slot: anchor, row: "lower", check: "rule" },
    { id: "open", title: "Opening", slot: opening, row: "upper", check: "rule" },
    ...(upgrade ? [{ id: "upgrade", title: "Upgrade", slot: upgrade, row: "lower", check: "evidence" }] : []),
    { id: "cutoff", title: "Cutoff", slot: cutoff, row: "upper", check: "rule" },
  ];

  const explanations = {
    rule: `The example commits the rule at slot ${anchor}, before opening at ${opening}. Only upgrades after ${opening} and through ${cutoff} qualify.`,
    evidence: upgrade
      ? `The example receipt points to a qualifying Loader-v3 upgrade at slot ${upgrade}. The verifier checks it against the committed slot window.`
      : "The verifier checks finalized upgrade evidence against the committed slot window.",
    settlement: agrees
      ? `The resolver records ${outcome}, which agrees with the evidence verdict of ${verdict}.`
      : `The resolver records ${outcome}, while the same evidence supports ${verdict}. The receipt shows the disagreement.`,
  };

  return (
    <div className={styles.explorer}>
      <div className={styles.market}>
        <div className={styles.marketHeader}>
          <div>
            <span className={styles.eyebrow}>Demo receipt</span>
            <h3>Was the program upgraded in the window?</h3>
          </div>
          <div className={styles.scenarios} role="group" aria-label="Settlement scenario">
            <button type="button" aria-pressed={agrees} onClick={() => setScenario("match")}>Matching</button>
            <button type="button" aria-pressed={!agrees} onClick={() => setScenario("mismatch")}>Staged mismatch</button>
          </div>
        </div>

        <div className={styles.tape} aria-label="Example Solana slot timeline">
          <div className={styles.rail}>
            <span className={styles.window} style={{ "--opening": `${position(opening)}%` } as CSSProperties} />
            {markers.map((marker) => (
              <div
                key={marker.id}
                className={styles.marker}
                style={{ "--slot-position": `${position(marker.slot)}%` } as CSSProperties}
                data-row={marker.row}
                data-selected={marker.check === check}
              >
                <span>{marker.title}<strong>{marker.slot}</strong></span>
              </div>
            ))}
          </div>
        </div>

        <dl className={styles.outcomes} aria-live="polite" aria-atomic="true" data-result={scenario}>
          <div><dt>Evidence verdict</dt><dd>{verdict}</dd></div>
          <div><dt>Resolver outcome</dt><dd>{outcome}</dd></div>
          <div><dt>Comparison</dt><dd>{agrees ? "MATCH" : "MISMATCH"}</dd></div>
        </dl>
      </div>

      <div className={styles.proof}>
        <div className={styles.checks} role="group" aria-label="Inspect the proof">
          {checks.map(({ id, title, label }) => (
            <button key={id} type="button" aria-pressed={check === id} aria-controls="proof-detail" onClick={() => setCheck(id)}>
              <span>{label}</span>
              <strong>{title}</strong>
            </button>
          ))}
        </div>
        <div id="proof-detail" className={styles.detail} aria-live="polite">
          <p>{explanations[check]}</p>
          <Link href={agrees ? "/r/demo" : "/r/demo-mismatch"}>
            {agrees ? "Open matching receipt" : "Open staged receipt"} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
