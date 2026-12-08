import Image from "next/image";
import Link from "next/link";

import { ScrollSteps } from "./scroll-steps";
import artwork from "./settlement-comparator.webp";
import styles from "./settlement-comparator.module.css";

const steps = [
  {
    phase: "Before opening",
    title: "Commit the rule",
    detail: "The operator anchors the upgrade window, target program, and resolver on Solana. The receipt carries the original rule so anyone can hash it and check the on-chain commitment.",
    fields: [["Rule", "Program upgrade in window"], ["Commitment", "Market PDA + rule hash"]],
  },
  {
    phase: "After cutoff",
    title: "Collect finalized evidence",
    detail: "The verifier checks the target program and its ProgramData account. When the latest deploy slot cannot answer the question, it searches finalized transaction history. Missing coverage can leave the verdict inconclusive.",
    fields: [["Window", "Opening < upgrade ≤ cutoff"], ["Evidence", "Program state + transactions"]],
  },
  {
    phase: "Receipt publication",
    title: "Re-run the receipt",
    detail: "The receipt packages the rule, verdict, and evidence references. Open it in a browser to recompute the receipt digest and run the evidence checks again without connecting a wallet.",
    fields: [["Digest", "Canonical JSON + SHA-256"], ["Access", "Public and wallet-free"]],
  },
  {
    phase: "Settlement",
    title: "Compare both outcomes",
    detail: "The designated resolver records the venue outcome. The verifier reads that record separately and shows whether it agrees with the evidence. The staged mismatch receipt shows what happens when the outcomes disagree.",
    fields: [["Evidence verdict", "YES"], ["Staged resolver outcome", "NO"]],
  },
] as const;

export default function HomePage() {
  return (
    <main className={styles.landing} data-settlement-landing>
      <div className={styles.wrap}>
        <section className={styles.hero} aria-labelledby="landing-title">
          <div className={styles.copy}>
            <h1 id="landing-title">Check what<br /><span>settled.</span></h1>
            <p>Check finalized Solana evidence against on-chain settlement.</p>
            <div className={styles.actions}>
              <Link href="/r/demo" className={styles.primary}>
                Verify a receipt <span aria-hidden="true">↗</span>
              </Link>
              <Link href="#how-it-works" className={styles.secondary}>
                See how it works
              </Link>
            </div>
          </div>

          <figure className={styles.visual}>
            <div className={styles.stage}>
              <Image
                src={artwork}
                alt="Two graphite plates engraved Evidence and Settlement meet at an amber seam."
                preload
                sizes="(min-width: 960px) 72vw, 100vw"
                className={styles.artwork}
              />
              <div className={styles.plateLayers} aria-hidden="true">
                {[styles.upperPlate, styles.lowerPlate].map((plate) => (
                  <div key={plate} className={plate}>
                    <Image src={artwork} alt="" loading="eager" sizes="(min-width: 960px) 72vw, 100vw" className={styles.artwork} />
                  </div>
                ))}
              </div>
              <div className={styles.impact} aria-hidden="true">
                <span /><span /><span /><span /><span /><span />
              </div>
              <div className={styles.scanField} aria-hidden="true">
                <span />
              </div>
            </div>
            <figcaption className={styles.sample}>
              <span>Demo comparison</span>
              <strong>MATCH <span aria-hidden="true">✓</span></strong>
            </figcaption>
          </figure>

          <div className={styles.receiptLine}>
            <span>Public receipts · Wallet-free verification</span>
            <Link href="/r/demo-mismatch">See a staged mismatch <span aria-hidden="true">↗</span></Link>
          </div>
        </section>

        <section className={styles.workflow} id="how-it-works" aria-labelledby="workflow-title">
          <header className={styles.workflowIntro}>
            <h2 id="workflow-title">How it works</h2>
            <p>Follow a market from its first rule commitment to the final settlement comparison.</p>
          </header>
          <ScrollSteps>
            {steps.map(({ phase, title, detail, fields }, index) => (
              <li key={title}>
                <details open={index === 0}>
                  <summary>
                    <span className={styles.stepTitle}>
                      <span className={styles.phase}>{phase}</span>
                      <span>{title}</span>
                    </span>
                    <span className={styles.expandMark} aria-hidden="true" />
                  </summary>
                  <div className={styles.stepBody}>
                    <p>{detail}</p>
                    <dl>
                      {fields.map(([label, value]) => (
                        <div key={label}>
                          <dt>{label}</dt>
                          <dd>{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </details>
              </li>
            ))}
          </ScrollSteps>
        </section>

        <section className={styles.examples} aria-labelledby="examples-title">
          <h2 id="examples-title">Read the two outcomes</h2>
          <div className={styles.exampleGrid}>
            <Link href="/r/demo" className={styles.matchExample}>
              <strong>Match</strong>
              <span>Evidence YES <span aria-hidden="true">/</span> Settlement YES</span>
              <span>Open example receipt <span aria-hidden="true">↗</span></span>
            </Link>
            <Link href="/r/demo-mismatch" className={styles.mismatchExample}>
              <strong>Staged mismatch</strong>
              <span>Evidence YES <span aria-hidden="true">/</span> Settlement NO</span>
              <span>Open staged receipt <span aria-hidden="true">↗</span></span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
