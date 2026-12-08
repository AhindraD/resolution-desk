"use client";

import { useEffect, useRef } from "react";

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
  const storyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const story = storyRef.current;
    if (!story) return;
    const chapters = [...story.querySelectorAll<HTMLElement>("article")];
    const diagrams = [...story.querySelectorAll<HTMLElement>("figure")];
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    function paint() {
      frame = 0;
      const focalLine = window.innerHeight * 0.62;
      const centers = chapters.map((chapter) => {
        const bounds = chapter.getBoundingClientRect();
        return bounds.top + bounds.height / 2;
      });
      const next = centers.findIndex((center) => center >= focalLine);
      const high = next < 0 ? centers.length - 1 : next;
      const low = Math.max(0, high - 1);
      const start = centers[low] ?? focalLine;
      const end = centers[high] ?? start;
      const progress = end === start ? 0 : (focalLine - start) / (end - start);
      const blend = Math.min(1, Math.max(0, (progress - 0.22) / 0.56));
      const eased = blend * blend * (3 - 2 * blend);
      const stage = eased < 0.5 ? low : high;

      chapters.forEach((chapter, index) => chapter.toggleAttribute("data-current", stage === index));
      diagrams.forEach((diagram, index) => {
        const weight = motion.matches || low === high
          ? Number(stage === index)
          : index === low ? 1 - eased : index === high ? eased : 0;
        diagram.style.opacity = String(weight);
        diagram.style.setProperty("--label-opacity", String(Math.max(0, (weight - 0.52) / 0.48)));
        diagram.style.transform = motion.matches
          ? "none"
          : `translateY(${(index - low - eased) * 13}px) scale(${0.97 + weight * 0.03})`;
        diagram.toggleAttribute("data-current", stage === index);
      });
    }

    function schedule() {
      if (!frame) frame = requestAnimationFrame(paint);
    }

    const size = new ResizeObserver(schedule);
    size.observe(story);
    window.addEventListener("scroll", schedule, { passive: true });
    motion.addEventListener("change", schedule);
    schedule();
    return () => {
      size.disconnect();
      window.removeEventListener("scroll", schedule);
      motion.removeEventListener("change", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className={styles.featureLayout} ref={storyRef}>
      <div className={styles.instrument} aria-hidden="true">
        {features.map(({ id }, index) => {
          const diagram = diagrams[id];
          return (
            <figure key={id} className={styles.diagram} data-stage={id} data-current={index === 0 ? "" : undefined}>
              <figcaption>
                <span>{diagram.caption}</span>
                <strong>{diagram.title}</strong>
              </figcaption>
              <div className={styles.trace}><span /><span /><span /></div>
              <dl className={styles.diagramPoints}>
                {diagram.points.map(([value, label]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </figure>
          );
        })}
      </div>
      <div className={styles.chapters}>
        {features.map(({ id, title, detail }, index) => (
          <article key={id} data-current={index === 0 ? "" : undefined}>
            <h3>{title}</h3>
            <p>{detail}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
