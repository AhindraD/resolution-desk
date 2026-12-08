import Image from "next/image";
import Link from "next/link";

import mark from "./icon.png";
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
    object: "rule",
  },
  {
    title: "Market readers",
    description: "Check a verdict and the resolver's outcome in your browser, without connecting a wallet.",
    href: "/r/demo",
    action: "Verify a receipt",
    object: "receipt",
  },
  {
    title: "Reviewers and builders",
    description: "Inspect the evidence trail, reproduce the checks, and see how incomplete history is handled.",
    href: "https://github.com/AhindraD/resolution-desk/blob/main/docs/SPECS.md",
    action: "Read the verification spec",
    object: "replay",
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

const hackathon = "https://hackathons.solana.com/hackathons/perps-and-prediction-markets";
const judgingPartners = [
  ["World", "https://world.xyz/"],
  ["Phoenix", "https://phoenix.trade/"],
  ["Solflare", "https://solflare.com/"],
  ["Phantom", "https://phantom.com/"],
] as const;

const eventSponsors = [
  ["Spark", "https://justspark.fun/"],
  ["OrbitFlare", "https://orbitflare.com/"],
  ["Helius", "https://www.helius.dev/"],
] as const;

const resources = [
  ["Solana Playground", "https://playground.solana.com/"],
  ["PREDICT pm-AMM docs", "https://predict-pm-amm.dev/"],
  ["OrbitFlare docs", "https://docs.orbitflare.com/"],
  ["Helius docs", "https://www.helius.dev/docs"],
] as const;

const footerGroups = [
  ["Product", [["◈", "Example receipt", "/r/demo"], ["▦", "Operator console", "/operator"]]],
  ["Documentation", [["⌨", "Source and setup", repository], ["▤", "Verification spec", `${repository}/blob/main/docs/SPECS.md`], ["☑", "Testing guide", `${repository}/blob/main/docs/TESTING.md`]]],
  ["Ecosystem", [["◇", "Solana", "https://solana.com/"], ["⚓", "Anchor", "https://www.anchor-lang.com/"], ["↗", "Hackathon event", hackathon]]],
] as const;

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
          {audiences.map(({ title, description, href, action, object }) => (
            <article key={title}>
              <div className={styles.objectBay} data-object={object} aria-hidden="true">
                <div className={styles.objectParts}><span /><span /><span /><span /></div>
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
          <div>
            <h2>Make the result stand up to a recheck.</h2>
            <p>Share one receipt for the rule, the evidence, and what actually settled.</p>
            <div className={styles.closingLinks}>
              <Link href="/r/demo">Verify an example <span aria-hidden="true">↗</span></Link>
              <Link href="/r/demo-mismatch">Open the staged mismatch <span aria-hidden="true">↗</span></Link>
            </div>
          </div>
          <div className={styles.brandStage} aria-hidden="true">
            <span /><span /><span />
            <Image src={mark} alt="" sizes="180px" />
          </div>
        </div>
        <section className={styles.footerCredits} aria-labelledby="credits-title">
          <h2 id="credits-title">Solana Perps and Prediction Markets Hackathon</h2>
          <div className={styles.creditGroups}>
            {([
              ["Judging partners", judgingPartners],
              ["Event sponsors", eventSponsors],
              ["Builder resources", resources],
            ] as const).map(([title, entries]) => (
              <div key={title}>
                <h3>{title}</h3>
                <ul>
                  {entries.map(([name, href]) => (
                    <li key={name}><a href={href}>{name} <span aria-hidden="true">↗</span></a></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
        <div className={styles.footerBase}>
          <Link href="/" className={styles.footerBrand}><Image src={mark} alt="" width={36} height={36} />Resolution Desk</Link>
          <nav className={styles.footerLinks} aria-label="Footer">
            {footerGroups.map(([heading, links]) => (
              <div key={heading}>
                <h3>{heading}</h3>
                {links.map(([icon, label, href]) => (
                  <Link key={label} href={href}><span aria-hidden="true">{icon}</span>{label}</Link>
                ))}
              </div>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
