"use client";

import { useState } from "react";

import styles from "./landing-story.module.css";

const features = [
  {
    id: "rule",
    title: "Lock the rule before opening",
    detail: "Commit the program, slot window, and resolver to a Solana Market account before the market opens. The original rule stays available for anyone to hash and check.",
  },
  {
    id: "evidence",
    title: "Follow the finalized evidence",
    detail: "Check Loader-v3 program state and upgrade transactions inside the committed window. Incomplete history can leave the result inconclusive.",
  },
  {
    id: "receipt",
    title: "Replay a wallet-free receipt",
    detail: "Share the rule, evidence references, and verdict in one receipt. Readers can recompute the digest and rerun the checks in their browser.",
  },
  {
    id: "settlement",
    title: "Compare the two outcomes",
    detail: "Read the resolver's recorded settlement independently of the verifier's verdict. A disagreement stays visible in the receipt.",
  },
] as const;

const diagrams = {
  rule: {
    title: "Rule commitment and market window",
    caption: "Illustrative slots",
    points: [["90", "Rule anchored"], ["100", "Opening"], ["110", "Cutoff"]],
  },
  evidence: {
    title: "Finalized upgrade inside the window",
    caption: "Illustrative slots",
    points: [["100", "Opening"], ["105", "Upgrade"], ["110", "Cutoff"]],
  },
  receipt: {
    title: "Receipt verification inputs",
    caption: "Browser replay",
    points: [["Rule", "Rehash"], ["Evidence", "Recheck"], ["Verdict", "Recompute"]],
  },
  settlement: {
    title: "Evidence YES versus settlement NO",
    caption: "Staged mismatch",
    points: [["YES", "Evidence"], ["≠", "Comparison"], ["NO", "Settlement"]],
  },
} as const;

export function FeatureStory() {
  const [active, setActive] = useState<(typeof features)[number]["id"]>("rule");
  const diagram = diagrams[active];

  return (
    <div className={styles.featureLayout}>
      <div className={styles.instrument} id="feature-diagram" aria-live="polite" aria-atomic="true">
        <figure key={active} className={styles.diagram} data-stage={active}>
          <figcaption>
            <span>{diagram.caption}</span>
            <strong>{diagram.title}</strong>
          </figcaption>
          <div className={styles.trace} aria-hidden="true"><span /><span /><span /></div>
          <dl className={styles.diagramPoints}>
            {diagram.points.map(([value, label]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </figure>
      </div>
      <div className={styles.featureChoices} role="group" aria-label="Verification stages">
        {features.map(({ id, title, detail }) => (
          <div className={styles.featureChoice} key={id}>
            <button type="button" aria-pressed={active === id} aria-controls="feature-diagram" onClick={() => setActive(id)}>
              {title}<span aria-hidden="true">{active === id ? "−" : "+"}</span>
            </button>
            {active === id && <p>{detail}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
