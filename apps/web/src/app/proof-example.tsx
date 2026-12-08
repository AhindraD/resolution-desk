import { buildDemoEnvelope } from "@/lib/demo-receipt";

import { ProofExplorer } from "./proof-explorer";
import styles from "./landing-story.module.css";

export function ProofExample() {
  const match = buildDemoEnvelope("MATCH");
  const mismatch = buildDemoEnvelope("MISMATCH");
  const core = match.receipt_core;
  const upgradeSlot = core.evaluation.checks
    .find((check) => check.id === "qualifying_upgrade")
    ?.references.find((reference) => reference.kind === "transaction")?.slot;
  const { start_slot: opening, end_slot: cutoff } = core.rule.window;

  return (
    <section className={styles.section} aria-labelledby="gap-title">
      <div className={styles.intro}>
        <h2 id="gap-title">The settlement is visible. Is the proof?</h2>
        <p>A resolver records an outcome. Switch settlements below to see what changes when you check the rule and evidence for yourself.</p>
      </div>
      <ProofExplorer
        anchor={core.anchor.slot}
        opening={opening}
        cutoff={cutoff}
        upgrade={upgradeSlot}
        verdict={core.evaluation.verdict}
        matchingOutcome={match.settlement_observation?.outcome}
        stagedOutcome={mismatch.settlement_observation?.outcome}
      />
    </section>
  );
}
