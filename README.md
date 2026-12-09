<p align="center">
  <img src="apps/web/src/app/icon.png" alt="Resolution Desk mark" width="72" />
</p>

<p align="center">
  <img src="docs/assets/settlement-comparator-cover.webp" alt="Resolution Desk. Check what settled. Graphite Evidence and Settlement plates meet at a glowing seam." width="100%" />
</p>

# Resolution Desk

**The market settled. Does the evidence agree?**

Resolution Desk gives Solana prediction markets a public receipt anyone can open and re-run without a wallet. The receipt shows the rule committed before trading, the verdict derived from finalized chain evidence, and the outcome the authorized resolver actually recorded.

## Technical demo

[![Watch the Resolution Desk technical demo on YouTube](docs/assets/yt-thubnail-resolution-desk-2.jpg)](https://youtu.be/Gm30Ug81-js)

[Watch on YouTube](https://youtu.be/Gm30Ug81-js) · [Download the MP4](docs/demos/resolution-desk-lifecycle-v2.mp4)

## Live preview

[Open Resolution Desk](https://resolution-desk-defi.vercel.app/) · [Staged mismatch](https://resolution-desk-defi.vercel.app/r/demo-mismatch) · [Matching example](https://resolution-desk-defi.vercel.app/r/demo)

Start with the staged mismatch. The evidence says **YES**, the demo resolver outcome says **NO**, and the receipt shows **`MISMATCH`**. Both example receipts work without a wallet and use labeled demo data.

The [devnet rehearsal](fixtures/demo-manifest.v1.json) records a real market, a qualifying upgrade, a second upgrade after cutoff, and finalized settlement. The [local validator rehearsal](#rehearse-the-full-lifecycle) repeats the lifecycle on a disposable test chain.

These four Chromium captures show the deployed landing page and staged receipt at desktop and mobile widths.

### Desktop

<table>
  <tr><th>Landing page</th><th>Staged mismatch receipt</th></tr>
  <tr>
    <td><img src="docs/assets/desktop-landing-live.webp" alt="Desktop Settlement Comparator landing page with Verify a receipt and Open operator actions" width="560" /></td>
    <td><img src="docs/assets/desktop-receipt-live.webp" alt="Desktop public receipt showing a labeled staged contradiction and a MISMATCH result" width="560" /></td>
  </tr>
</table>

### Mobile

<table>
  <tr><th>Landing page</th><th>Staged mismatch receipt</th></tr>
  <tr>
    <td><img src="docs/assets/mobile-landing-live.webp" alt="Mobile landing page with stacked actions and a 3D evidence and settlement illustration" width="310" /></td>
    <td><img src="docs/assets/mobile-receipt-live.webp" alt="Mobile public receipt showing an evidence verdict of YES and a staged resolver outcome of NO" width="310" /></td>
  </tr>
</table>

<details>
  <summary>Previous previews</summary>

  [Desktop landing](docs/assets/desktop-landing.webp) · [Desktop receipt](docs/assets/desktop-receipt.webp) · [Mobile landing](docs/assets/mobile-landing.webp) · [Mobile receipt](docs/assets/mobile-receipt.webp)

</details>

## How it works

![Four steps from rule to receipt. Commit the rule before opening, evaluate finalized evidence after cutoff, publish the receipt, and compare the verdict with recorded settlement.](docs/assets/receipt-flow.svg)

1. **Commit the rule before the window.** The operator anchors the canonical rule digest to a Market PDA. The rule binds the market, cluster genesis hash, resolver, target Program and ProgramData, slot window, and evidence policy. The verifier checks the finalized creation transaction and Market account.
2. **Evaluate finalized evidence after cutoff.** The first market type is `program_upgrade_in_window`. It asks whether an already-deployed Loader-v3 program received a successful `Upgrade` after opening slot `S` and at or before cutoff `C` (`S < upgradeSlot <= C`). The verifier checks program state and transaction history and returns `YES`, `NO`, `PENDING`, `INVALID_RULE`, or `INCONCLUSIVE`. Incomplete coverage can leave the outcome inconclusive.
3. **Publish a tamper-evident receipt.** The receipt core includes the full rule, rule hash, anchor, finalized evidence references, checks, and coverage gaps. RFC 8785 canonical JSON and domain-separated SHA-256 produce the digest. Republishing the same digest returns the existing receipt.
4. **Compare the outcome.** The designated resolver signs a single settlement referencing the receipt digest. The wallet-free visitor can fetch finalized records, recompute the verdict in the browser, and see `MATCH`, `MISMATCH`, `PENDING`, or `UNVERIFIABLE`. The published receipt core stays available for comparison with later observations.

## Architecture

![Architecture diagram showing a locally signing operator wallet, a wallet-free browser, the shared TypeScript verifier, Next.js route handlers, PostgreSQL receipt storage, and finalized Solana accounts and transactions.](docs/assets/system-architecture.svg)

| Layer | Responsibility |
| --- | --- |
| **Next.js app** | Builds unsigned transactions for the operator, serves public receipts, and provides bounded same-origin access to finalized Solana RPC records. Operators sign locally. RPC credentials stay on the server. |
| **Shared TypeScript verifier** | Validates rule and receipt schemas with Zod, performs canonical hashing, decodes Loader-v3 accounts and instructions, and evaluates evidence in Node and the browser. |
| **Anchor program** | Stores the immutable commitment and designated resolver in the Market PDA. It enforces settlement after cutoff and records the outcome, receipt digest, and settlement slot once. |
| **Solana RPC** | Supplies finalized program state, Market state, and transaction history. A separate archive endpoint must match the expected genesis hash. Signature paging alone cannot prove absence. |
| **PostgreSQL + Drizzle** | Stores published receipt JSON by digest. Solana remains the source of truth for commitments and settlement. |

The [architecture notes](docs/ARCHITECTURE.md) cover component boundaries and evidence flow. The [specs](docs/SPECS.md) define schemas, RPC contracts, and verdict rules.

## Quick start

Use Node.js **24.23.0** and pnpm **12.26.0**. On Windows, use WSL2 Ubuntu for the Solana and Anchor tools.

```bash
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm build
pnpm start
```

Keep the full pnpm workspace available when building. Both the root build and `pnpm --dir apps/web run build` compile the verifier workspace package before Next.js.

Open [the landing page](http://127.0.0.1:3000/) or go straight to the [staged mismatch](http://127.0.0.1:3000/r/demo-mismatch). The built-in demo receipts work without RPC configuration.

Demo links work without a database. Live receipt publication and lookup use `DATABASE_URL`. Drizzle migrations use `DATABASE_MIGRATION_URL`.

Local Docker (persistent volume on loopback `:5432`):

```bash
pnpm db:up
```

That starts `resolution-desk-postgres`, migrates the schema, and grants the least-privilege `receipt_writer` role. Copy the local PostgreSQL values from `.env.example` into your ignored root `.env` and export them before running the app or migration commands.

```bash
pnpm db:migrate
pnpm db:import-sqlite /absolute/path/to/receipts.sqlite # only when transferring an existing store
```

The importer opens the old file read-only, preserves receipt digests and publication timestamps, and skips digests already present. See the [database setup](docs/TESTING.md#postgresql-receipt-storage) for role grants and disposable test PostgreSQL, or the [hosted checklist](docs/TESTING.md#hosted-vercel-and-neon-smoke) for Vercel + Neon.

For manual operator use, copy `.env.example` to the ignored root `.env` and/or `apps/web/.env.local` and set `SOLANA_RPC_URL`, `SOLANA_CLUSTER`, and `SOLANA_GENESIS_HASH`. Set `NEXT_PUBLIC_SOLANA_CLUSTER=local` before building for the default local wallet endpoint. If you use a custom browser endpoint, keep its URL credential-free. Put private archive credentials in `SOLANA_ARCHIVE_RPC_URL` on the server.

### Rehearse the full lifecycle

With the pinned Solana and Anchor tools installed, run:

```bash
pnpm test:program
pnpm build
pnpm --filter @resolution-desk/web exec playwright install chromium
pnpm test:local-smoke
pnpm test:local-upgrade-smoke
```

The first smoke verifies an unchanged target and a state-backed `NO`. The second verifies `YES` after a post-cutoff upgrade. For a manual run, save the canonical rule JSON and finalized creation signature from the operator console. Use them to evaluate after cutoff, then publish the receipt and settle against its digest.

### Regression checks

```bash
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm test:integration
pnpm test:e2e
```

## Scope and evidence

- **Verified locally.** The [progress ledger](docs/PROGRESS.md) records validator signatures, receipt digests, and browser results. The offline integration suite replays a sanitized local Loader-v3 transaction.
- **Verified on owner-controlled devnet.** Desk and smoke-target programs are deployed; create → in-window upgrade → late upgrade → settle was finalized and rechecked wallet-free. Public addresses and digests are listed in [`fixtures/demo-manifest.v1.json`](fixtures/demo-manifest.v1.json).
- **Deliberate demo scenarios.** The mismatch page uses staged data. The browser smoke also simulates a temporary RPC failure and withholds transaction bodies to exercise the inconclusive state.
- **Hosted status.** The Vercel landing page and built-in receipts are public. The Neon schema and restored receipt were verified directly, but the production API returned `503 RECEIPT_STORAGE_UNAVAILABLE` for that receipt on December 9, 2026. A successful hosted recheck and production browser-wallet rehearsal remain open.
- **Test markets only.** The baseline covers Loader-v3 upgrade windows and records settlement without custody, trading, payouts, or dispute windows. Historical mainnet examples are read-only replays. A pre-window commitment is only verifiable when one actually exists.

### Release candidate checks

From a clean checkout with Node 24.23.0, pnpm 12.26.0, and Docker available:

```bash
pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm db:up
pnpm lint && pnpm typecheck && pnpm test:unit && pnpm test:integration
pnpm test:program
NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build
CI=1 pnpm test:e2e
```

Opt-in live paths (need funded signers / keyed RPC in ignored `.env`): `pnpm test:devnet-preflight`, `pnpm test:devnet-smoke`, `pnpm test:local-smoke`, `pnpm test:local-upgrade-smoke`.

## Repository map

| Path | What’s inside |
| --- | --- |
| `apps/web/` | Operator console, public receipts, and API routes |
| `packages/verifier/` | Rule and receipt schemas, hashing, chain decoders, and verdict logic |
| `programs/resolution_desk/` | Anchor rule commitment and resolver settlement |
| `tests/` and `fixtures/` | Program invariants, integration tests, and recorded transaction evidence |
| `docs/` | [Project intent](docs/LETTER_OF_INTENT.md), [decisions](docs/DECISIONS.md), and [test commands](docs/TESTING.md) |
