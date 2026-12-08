import Image from "next/image";
import Link from "next/link";

import artwork from "./settlement-comparator.webp";
import styles from "./settlement-comparator.module.css";

const steps = [
  ["Commit the rule", "Anchor the market rule on Solana before the opening slot."],
  ["Collect evidence", "Check finalized program state and upgrade transactions after cutoff."],
  ["Compare settlement", "Re-run the receipt and compare its verdict with the resolver’s on-chain outcome."],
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
          <h2 id="workflow-title">How it works</h2>
          <ol>
            {steps.map(([label, detail]) => (
              <li key={label}>
                <h3>{label}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </main>
  );
}
