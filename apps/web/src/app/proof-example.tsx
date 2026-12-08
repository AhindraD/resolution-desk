"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import styles from "./proof-explorer.module.css";
import story from "./landing-story.module.css";

const problems = [
  {
    key: "rule",
    label: "Rule ?",
    title: "No fixed rule up front",
    body: "Trading starts before anyone can point to one on-chain condition.",
    mark: { x: 96, y: 68 },
  },
  {
    key: "evidence",
    label: "Evidence ?",
    title: "Evidence stays scattered",
    body: "The real answer sits in RPC history, screenshots, or chat.",
    mark: { x: 168, y: 98 },
  },
  {
    key: "compare",
    label: "Compare ?",
    title: "Settlement has no check",
    body: "You see YES or NO. You usually cannot re-check why.",
    mark: { x: 240, y: 128 },
  },
] as const;

/** Rough YES probability path for a prediction-style chart. */
const yesPath =
  "M36 118 C58 112, 72 128, 90 108 C108 88, 122 96, 140 84 C158 72, 170 90, 188 78 C206 66, 218 74, 236 58 C248 48, 258 52, 270 44";

type Step = 0 | 1 | 2 | 3 | 4;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function MarketDiagram({ step }: { step: Step }) {
  const settled = step >= 1;
  const shownGaps = Math.max(0, step - 1);

  return (
    <figure className={styles.diagram}>
      <svg
        viewBox="0 0 320 220"
        role="img"
        aria-label="Settlement happened, but rule, evidence, and comparison are missing"
      >
        <defs>
          <linearGradient id="yesFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8bf2bd" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#8bf2bd" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="noFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f5a273" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#f5a273" stopOpacity="0" />
          </linearGradient>
          <clipPath id="chartClip">
            <rect x="28" y="28" width="264" height="140" rx="2" />
          </clipPath>
        </defs>

        {/* Axes */}
        <line x1="36" y1="168" x2="292" y2="168" stroke="#4a3856" strokeWidth="1" />
        <line x1="36" y1="36" x2="36" y2="168" stroke="#4a3856" strokeWidth="1" />
        <text x="36" y="186" fill="#8a758f" fontSize="9" fontFamily="ui-monospace, monospace">
          open
        </text>
        <text x="150" y="186" textAnchor="middle" fill="#8a758f" fontSize="9" fontFamily="ui-monospace, monospace">
          trade
        </text>
        <text x="270" y="186" textAnchor="end" fill="#8a758f" fontSize="9" fontFamily="ui-monospace, monospace">
          settle
        </text>
        <text x="30" y="42" textAnchor="end" fill="#8a758f" fontSize="8" fontFamily="ui-monospace, monospace">
          YES
        </text>
        <text x="30" y="164" textAnchor="end" fill="#8a758f" fontSize="8" fontFamily="ui-monospace, monospace">
          NO
        </text>

        {/* Grid */}
        {[0.25, 0.5, 0.75].map((t) => (
          <line
            key={t}
            x1="36"
            y1={36 + 132 * (1 - t)}
            x2="292"
            y2={36 + 132 * (1 - t)}
            stroke="#2e2238"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
        ))}

        <g clipPath="url(#chartClip)">
          <path
            className={styles.yesArea}
            d={`${yesPath} L270 168 L36 168 Z`}
            fill="url(#yesFill)"
          />
          <path
            className={styles.yesLine}
            d={yesPath}
            fill="none"
            stroke="#8bf2bd"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Settlement stamp on the chart */}
        <g className={settled ? styles.settleOn : styles.settleOff} aria-hidden={!settled}>
          <line x1="270" y1="36" x2="270" y2="168" stroke="#8bf2bd" strokeWidth="1.5" strokeDasharray="3 4" />
          <rect x="246" y="34" width="46" height="24" rx="3" fill="#1a2a22" stroke="#8bf2bd" strokeWidth="1.5" />
          <text
            x="269"
            y="51"
            textAnchor="middle"
            fill="#8bf2bd"
            fontSize="12"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            YES
          </text>
        </g>

        {/* Missing proof callouts */}
        {problems.map((problem, index) => {
          const visible = shownGaps > index;
          const labelWidth = problem.label.length * 6.6 + 12;
          const labelX = problem.mark.x - labelWidth / 2;
          const labelY = problem.mark.y + 14;
          return (
            <g
              key={problem.key}
              className={visible ? styles.gapOn : styles.gapOff}
              style={{ transitionDelay: `${index * 40}ms` }}
            >
              <circle cx={problem.mark.x} cy={problem.mark.y} r="5" fill="#1a1224" stroke="#f5a273" strokeWidth="1.5" />
              <circle cx={problem.mark.x} cy={problem.mark.y} r="9" fill="none" stroke="#f5a273" strokeWidth="1" opacity="0.35" />
              <rect
                x={labelX}
                y={labelY}
                width={labelWidth}
                height="20"
                rx="3"
                fill="#1a1224"
                stroke="#8a6d7d"
                strokeWidth="1.25"
                strokeDasharray="4 3"
              />
              <text
                x={problem.mark.x}
                y={labelY + 14}
                textAnchor="middle"
                fill="#cbbbcf"
                fontSize="10"
                fontFamily="ui-monospace, monospace"
              >
                {problem.label}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption>Market settles. Proof pieces never show up.</figcaption>
    </figure>
  );
}

export function ProofExample() {
  const rootRef = useRef<HTMLElement>(null);
  const [step, setStep] = useState<Step>(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const revealAll = () => {
      setStep(4);
      setStarted(true);
    };

    if (media.matches) {
      revealAll();
      return;
    }

    const onMotionChange = () => {
      if (media.matches) revealAll();
    };
    media.addEventListener("change", onMotionChange);

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setStarted(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(node);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", onMotionChange);
    };
  }, []);

  useEffect(() => {
    if (!started || prefersReducedMotion()) return;

    const timers = [
      window.setTimeout(() => setStep(1), 700),
      window.setTimeout(() => setStep(2), 1600),
      window.setTimeout(() => setStep(3), 2500),
      window.setTimeout(() => setStep(4), 3400),
    ];
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [started]);

  const shownProblems = Math.max(0, step - 1);

  return (
    <section ref={rootRef} className={story.section} aria-labelledby="gap-title">
      <div className={story.intro}>
        <h2 id="gap-title">Settlement happens. Proof does not.</h2>
        <p>An outcome gets published. The pieces that would let anyone re-check it stay missing.</p>
      </div>

      <div className={styles.split}>
        <MarketDiagram step={step} />
        <ol className={styles.problems} aria-live="polite">
          {problems.map((problem, index) => {
            const visible = shownProblems > index;
            return (
              <li
                key={problem.key}
                className={visible ? styles.problemOn : styles.problemOff}
                aria-hidden={!visible}
              >
                <span className={styles.index}>0{index + 1}</span>
                <div>
                  <h3>{problem.title}</h3>
                  <p>{problem.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      <p className={styles.bridge}>
        Resolution Desk puts the rule, evidence, and settlement side by side in one wallet-free receipt.{" "}
        <Link href="/r/demo">
          See an example <span aria-hidden="true">↗</span>
        </Link>
      </p>
    </section>
  );
}
