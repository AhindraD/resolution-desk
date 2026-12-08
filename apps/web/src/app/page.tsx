import Image from "next/image";
import Link from "next/link";

import { ComparatorScene } from "./comparator-scene";
import { LandingStory } from "./landing-story";
import artwork from "./settlement-comparator.webp";
import styles from "./settlement-comparator.module.css";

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
                alt=""
                preload
                sizes="(min-width: 960px) 72vw, 100vw"
                className={styles.artwork}
              />
              <ComparatorScene />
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

        <LandingStory />
      </div>
    </main>
  );
}
