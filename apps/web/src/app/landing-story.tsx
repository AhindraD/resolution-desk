import type { CSSProperties } from "react";
import Link from "next/link";

import { FeatureStory } from "./feature-story";
import styles from "./landing-story.module.css";

const gaps = [
  ["A result without the rule", "A settlement record can show YES or NO. To check whether it followed the rules, you also need the exact condition committed before opening."],
  ["Evidence scattered across RPC calls", "Program state and upgrade transactions answer different questions. A missing transaction or a history gap can leave the result unresolved."],
  ["A verdict without a comparison", "Even with the evidence in hand, a reader still has to compare it with the resolver's actual on-chain settlement."],
] as const;

const audiences = [
  {
    title: "Market operators",
    description: "Commit the rule up front and hand readers a receipt they can replay after settlement.",
    href: "/operator",
    action: "Open operator",
    pixels: ["0001111000", "0012222100", "0123333210", "0123223210", "0123333210", "0012222100", "0001221000", "0001221000", "0012222100", "0111111110"],
    palette: ["#642d59", "#de8a62", "#ffdab0"],
  },
  {
    title: "Market readers",
    description: "Check a verdict and the resolver's outcome in your browser, without connecting a wallet.",
    href: "/r/demo",
    action: "Verify a receipt",
    pixels: ["0000000000", "0001111000", "0012222100", "0123333210", "1233223321", "1233233321", "0123333210", "0012222100", "0001111000", "0000000000"],
    palette: ["#3f3478", "#9872ec", "#e7ccff"],
  },
  {
    title: "Reviewers and builders",
    description: "Inspect the evidence trail, reproduce the checks, and see how incomplete history is handled.",
    href: "https://github.com/AhindraD/resolution-desk/blob/main/docs/SPECS.md",
    action: "Read the verification spec",
    pixels: ["0011110000", "0122221000", "1233332100", "1231132100", "1231132100", "1233332100", "0122222210", "0011112221", "0000001221", "0000000110"],
    palette: ["#205957", "#48ad8e", "#a9f7ce"],
  },
] as const;

const matrix = [
  ["Find the recorded outcome", true, true, true],
  ["Check a pre-open rule commitment", false, "If available", true],
  ["Replay finalized evidence checks", false, "Write your own", true],
  ["Share a replayable receipt", false, "Custom build", true],
  ["Surface unknown coverage and mismatches", false, "Manual review", true],
] as const;

const repository = "https://github.com/AhindraD/resolution-desk";

function pixelStyle(pixels: readonly string[], palette: readonly string[]): CSSProperties {
  const shadows = pixels.flatMap((row, y) =>
    [...row].flatMap((pixel, x) => pixel === "0" ? [] : [
      `calc(var(--pixel) * ${x}) calc(var(--pixel) * ${y}) ${palette[Number(pixel) - 1]}`,
    ]),
  );
  return { boxShadow: shadows.join(", ") };
}

function comparisonValue(value: boolean | string) {
  if (typeof value === "string") return value;
  return <span className={value ? styles.yes : styles.no} aria-label={value ? "Included" : "Outside this view"}>{value ? "✓" : "—"}</span>;
}

export function LandingStory() {
  return (
    <div className={styles.story}>
      <section className={styles.section} aria-labelledby="gap-title">
        <div className={styles.intro}>
          <h2 id="gap-title">The settlement is visible. Is the proof?</h2>
          <p>Three checks sit between a recorded outcome and a conclusion you can reproduce.</p>
        </div>
        <div className={styles.gaps}>
          {gaps.map(([title, detail]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="how-it-works" className={styles.section} aria-labelledby="workflow-title">
        <div className={styles.intro}>
          <h2 id="workflow-title">How it works</h2>
          <p>Follow the checks for a Solana program upgrade market, from the opening rule to the recorded outcome.</p>
        </div>
        <FeatureStory />
      </section>

      <section className={styles.section} aria-labelledby="audience-title">
        <div className={styles.intro}><h2 id="audience-title">Who it’s for</h2></div>
        <div className={styles.audiences}>
          {audiences.map(({ title, description, href, action, pixels, palette }) => (
            <article key={title}>
              <div className={styles.pixelStage} style={{ "--pixel-glow": palette[0] } as CSSProperties} aria-hidden="true">
                <div className={styles.pixelArt}><span style={pixelStyle(pixels, palette)} /></div>
              </div>
              <div className={styles.audienceCopy}>
                <h3>{title}</h3>
                <p>{description}</p>
                <Link href={href}>{action} <span aria-hidden="true">↗</span></Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.section} aria-labelledby="comparison-title">
        <div className={styles.intro}>
          <h2 id="comparison-title">How it compares</h2>
          <p>For the supported market type, here’s what each verification workflow gives you out of the box.</p>
        </div>
        <div className={styles.tableFrame} role="region" aria-label="Verification workflow comparison" tabIndex={0}>
          <table>
            <thead><tr>
              <th scope="col">Verification step</th>
              <th scope="col">Settlement record alone</th>
              <th scope="col">Manual explorer / RPC</th>
              <th scope="col">Resolution Desk</th>
            </tr></thead>
            <tbody>
              {matrix.map(([capability, record, manual, desk]) => (
                <tr key={capability}>
                  <th scope="row">{capability}</th>
                  <td>{comparisonValue(record)}</td>
                  <td>{comparisonValue(manual)}</td>
                  <td>{comparisonValue(desk)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className={styles.footer}>
        <div className={styles.closing}>
          <h2>See where the outcomes diverge.</h2>
          <Link href="/r/demo-mismatch">Open the staged mismatch <span aria-hidden="true">↗</span></Link>
        </div>
        <nav className={styles.footerLinks} aria-label="Footer">
          <div>
            <h3>Resolution Desk</h3>
            <Link href="/r/demo">Example receipt</Link>
            <Link href="/operator">Operator console</Link>
          </div>
          <div>
            <h3>Docs</h3>
            <a href={repository}>Source and setup</a>
            <a href={`${repository}/blob/main/docs/SPECS.md`}>Verification spec</a>
            <a href={`${repository}/blob/main/docs/TESTING.md`}>Testing guide</a>
          </div>
          <div>
            <h3>Ecosystem</h3>
            <a href="https://solana.com/">Solana</a>
            <a href="https://www.anchor-lang.com/">Anchor</a>
          </div>
        </nav>
      </footer>
    </div>
  );
}
