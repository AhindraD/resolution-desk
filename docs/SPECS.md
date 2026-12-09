# Resolution Desk specifications

Status: CP-03 evidence evaluator landed. Source of truth for requirements; revise when behavior changes.

## Accepted scope

- Main track only: one market type, `program_upgrade_in_window`, for an already-deployed Loader-v3 program.
- Complete lifecycle uses a self-controlled local or authorized-devnet program.
- Test market records settlement and holds no user funds.
- Out of baseline: real-money trading, payouts, dispute windows, sponsor integrations, additional market types, and mainnet writes. The public web deployment serves a devnet test-market workflow.
- Refund/cancellation policy may be described as configured; label it executed only when the venue does it and the app can verify that action.
- Window wording: after opening slot `S` and at or before cutoff `C`, with `S < upgradeSlot <= C` and `S < C` (exclusive opening boundary).

## Requirements

| ID | Requirement | Primary checkpoints |
| --- | --- | --- |
| `RD-01` | Anchor an immutable rule before the market window and associate it with the intended market and cluster. | CP-02, CP-04, CP-05 |
| `RD-02` | Derive an evidence verdict from finalized Solana state and transactions. Preserve uncertainty where coverage is insufficient. | CP-03, CP-05, CP-06 |
| `RD-03` | Produce a versioned, tamper-evident receipt. A wallet-free visitor can independently recompute its checks. | CP-02, CP-05 |
| `RD-04` | Read actual settlement from chain state, compare it to the evidence verdict, and display the resolver’s authority. | CP-04, CP-05 |
| `RD-05` | Deliver a repeatable, accessible demo that distinguishes genuine execution, staged contradictions, and simulated provider failures. | CP-05, CP-06, CP-07 |
| `RD-06` | Keep credentials private and read workloads bounded. Test failures and retries. | CP-01, CP-03, CP-05 |

## Invariants

1. Rule commitment precedes opening slot `S`. Creation slot satisfies `created_slot < S`.
2. Verdicts use finalized reads only. Missing coverage yields `INCONCLUSIVE`, never inferred absence.
3. Receipt core hashes exclude settlement and presentation metadata. Re-verification must not mutate the published core.
4. Settlement is single-use, resolver-signed, and may intentionally disagree with evidence (`MISMATCH` is valid).
5. Visitors verify without a wallet. Operator signing stays local.
6. Secrets never enter Git, fixtures, screenshots, browser bundles, `NEXT_PUBLIC_*`, or logs.

## Version 1 rule schema

Serialize with unsigned decimal strings for u64 slots and market IDs (no leading zeroes except `"0"`). Public keys are canonical base58. Digests are lowercase 64-character hex. Reject unknown fields on persisted v1 objects.

```json
{
  "version": 1,
  "market_type": "program_upgrade_in_window",
  "market": {
    "id": "1",
    "operator": "<base58>",
    "resolver": "<base58>",
    "program_id": "<Resolution Desk program base58>",
    "address": "<market PDA base58>"
  },
  "network": { "cluster": "devnet", "genesis_hash": "<base58>" },
  "target": { "program": "<base58>", "programdata": "<base58>" },
  "window": { "start_slot": "100", "end_slot": "200" },
  "predicate": "loader_v3_successful_upgrade_v1",
  "evidence_policy": "finalized_loader_v3_v1",
  "fallback": { "on_inconclusive": "manual_review" }
}
```

- Market PDA seeds: `["market", operator bytes, market_id as eight little-endian bytes]` under the Resolution Desk program.
- Canonical hash input: UTF-8 of domain + newline + RFC 8785 JSON. Domains: `resolution-desk/rule/v1`, `resolution-desk/receipt/v1`.
- Fallback `manual_review` creates no payout, refund, or implied verdict.

## Receipt envelope

```json
{
  "receipt_core": {
    "version": 1,
    "rule": {},
    "rule_hash": "<hex>",
    "anchor": { "signature": "<base58>", "slot": "90" },
    "evaluation": {
      "finalized_context_slot": "210",
      "verdict": "YES",
      "checks": [],
      "coverage_gaps": []
    },
    "verifier_version": "1.0.0"
  },
  "receipt_hash": "<hex>",
  "settlement_observation": {
    "confirmation": "confirmed_finalized",
    "signature": "<base58>",
    "outcome": "YES",
    "comparison": "MATCH"
  }
}
```

### Verdicts and comparisons

| Field | Values |
| --- | --- |
| Evidence verdict | `PENDING`, `INVALID_RULE`, `YES`, `NO`, `INCONCLUSIVE` |
| Check status | `pass`, `fail`, `unknown`, `not_applicable` |
| Settlement comparison | `MATCH`, `MISMATCH`, `PENDING`, `UNVERIFIABLE` |

Stable check IDs: `cluster`, `rule_hash`, `anchor`, `close`, `target_linkage`, `lifecycle`, `qualifying_upgrade`, `archive_coverage`, `settlement`.

### Evidence decision order

Apply in order for the intended cluster, target program, and ProgramData account:

1. Invalid rule digest/cluster/anchor/pre-window commitment → `INVALID_RULE`.
2. Finalized context has not passed cutoff → `PENDING`.
3. Successful matching Upgrade in `(S,C]` → `YES`.
4. Latest validated deploy inside window with continuity → `YES` (state).
5. Latest validated deploy at or before `S` with post-cutoff continuity → `NO` (state).
6. Later deploy/lifecycle with full coverage and zero qualifying events → `NO`.
7. Later deploy/lifecycle without coverage → `INCONCLUSIVE`.
8. Failed upgrades, deployments, and authority changes never qualify.

Boundary tests required: slots `S`, `S+1`, `C`, `C+1`.

## Anchor program ABI (v1)

| Item | Contract |
| --- | --- |
| `Market` | Version, bump, market ID, operator, resolver, rule hash, target Program and ProgramData, captured deploy slot, opening slot, cutoff, creation slot, typed settlement state. |
| `create_market` | Operator signs. PDA derivation, loader ownership, Program↔ProgramData link, live executable, `captured_deploy_slot <= creation_slot < start_slot < end_slot`. No duplicate replace. |
| `settle` | Resolver signs once after cutoff with approved outcome and receipt digest. Emits `MarketSettled`. |
| Limits | No rule edit, resolver rotate, settlement overwrite, collateral, or user payouts. |

Project-specific errors must distinctly cover duplicate settlement, bad target linkage, invalid window, early settlement, and unauthorized resolver.

## RPC contract

Read methods: `getGenesisHash`, `getSlot`, `getAccountInfo` / `getMultipleAccounts`, `getSignaturesForAddress`, `getTransaction`. Optional coverage: `getBlocks`, `getBlock`.

Server RPC facade: same-origin, validated methods/inputs, timeouts, bounded concurrency and scans. Keys stay server-side.

## UX states

Operator: create preview/confirm, evidence review, publish, settle request with confirmed chain read.

Public receipt order: rule → verdict → why → evidence links → settlement comparison.

Required labeled states: progress, retry, invalid, pending, matching, mismatch, unverified/inconclusive. Keyboard-accessible; visitor path has no wallet prompt.

## Package layout

| Path | Responsibility | Status |
| --- | --- | --- |
| `packages/verifier/` | Schemas, hashing, decoders, coverage, verdicts, settlement comparison | CP-03: Loader-v3 decode, RPC parse, decision table, collector |
| `programs/resolution_desk/` | Rule commitment and test-market settlement | CP-04: create_market/settle + LiteSVM tests |
| `apps/web/` | Operator flow, `/r/[id]`, RPC facade, PostgreSQL receipt store | CP-05 verified; local Docker Postgres via `pnpm db:up` |
| `scripts/` and `fixtures/` | Setup, rehearsal, sanitized manifests | `fixtures/demo-manifest.v1.json` registers live vs staged demo evidence |
| `tests/` | Unit, integration, program, browser, opt-in live smoke | Unit tests live beside packages; integration stub ready |

## Configuration (placeholder names only)

| Env | Role |
| --- | --- |
| `SOLANA_RPC_URL` | Primary JSON-RPC endpoint |
| `SOLANA_CLUSTER` | Explicit cluster label |
| Expected genesis hash | Bound with cluster identity |
| `SOLANA_ARCHIVE_RPC_URL` | Server-only archival reads |

## Open questions

1. Bounded block-scan strategy for proving historical `NO` (signature paging alone is intentionally insufficient; see DEC-011).
2. Whether a Memo attestation format is specified in v1 beyond “not a trust root.”
3. Hosted receipt storage smoke and production wallet-extension rehearsal (see [testing](TESTING.md#hosted-vercel-and-neon-smoke)).

### Live receipt verification

The evaluation route derives Market identity from the configured Resolution Desk program, operator and u64 market ID. It checks the finalized account discriminator, version, owner, PDA bump, rule digest, resolver, target pair and slots. It verifies the supplied creation transaction at the stored creation slot against the original instruction bytes and account order. The program checks the actual Loader-v3 ProgramData deploy slot at creation. A changed rule or wrong creation transaction cannot yield a live receipt.

For the unchanged-target path, both finalized target account contexts must be beyond cutoff. The latest recorded deployment must be no later than the verified creation slot. If the deployment is newer, the live collector requires positive transaction evidence or reports uncertainty. Signature paging does not establish historical absence.

The wallet-free receipt recheck requests bounded RPC observations for the same rule and signature and runs anchor validation and evidence evaluation in the browser. It displays a second observation without changing the published receipt. An open Market displays PENDING even when the published receipt already has a conclusive verdict. For a settled Market, MATCH or MISMATCH requires a comparable verdict and the published receipt digest to match the digest in the finalized Market. An unreadable settlement, unknown verdict, or digest mismatch displays UNVERIFIABLE. A digest mismatch is shown explicitly. Demo settlement observations are displayed only for the golden demo receipt.

### Settlement Comparator landing page

The landing hero introduces wallet-free settlement verification with the headline “Check what settled.” The amber and violet lighting illuminates two graphite plates labeled Evidence and Settlement. The mint match indicator is captioned “Settlement comparison.” The primary action opens the wallet-free example receipt, the secondary action jumps to “How we solve this,” and a separate link opens the labeled staged mismatch. Operators can reach the console from the header. The README uses a dedicated Settlement Comparator cover and the same comparator mark as the app.

The hero renders beveled graphite plates in WebGL, with a Canvas 2D fallback and original artwork before initialization. A damped spring controls separation. Contact drives a glowing seam, spark trails, moving vapor, and a brief mint pulse on the demo MATCH indicator. Horizontal pointer position changes reflections and perspective, and distance from the vertical center changes separation. Rendering pauses offscreen and after settling. Reduced motion renders a still joined pose.

Below the hero, “Settlement happens. Proof does not.” pairs a prediction-style YES/NO chart with missing rule/evidence/compare markers. As each marker appears, its matching problem detail pops in on the right and stays. Reduced motion shows the settled chart and all details at once. A short bridge line links to an example receipt. “How we solve this” pairs four readable scroll chapters with a pinned diagram that blends continuously between stages and reverses with scroll. Reduced motion snaps between diagrams. Slots are illustrative and the disagreement is staged. Audience cards assemble metal verification objects in supporting browsers and link operators, readers, and reviewers to relevant entry points. The comparison table contrasts the supported Resolution Desk flow with a settlement record alone and a manual explorer/RPC workflow. The footer credits main-track judging partners, event sponsors, and builder resources from the official hackathon listing. The footer pairs an animated Resolution Desk mark and receipt actions with icon links to the product, docs, and ecosystem.

### Judge-facing README

The README links to the deployed landing page, clearly labeled staged and matching receipts, and the verified devnet and disposable-validator rehearsals. It embeds the Settlement Comparator cover and mark, the four-step receipt flow and system architecture as SVG images, and four Chromium captures from the deployed UI for the landing page and staged mismatch at desktop (1440 × 900) and mobile (390 × 920). Previous images remain linked in an archive. Accompanying text describes both diagrams and covers the exclusive opening boundary, finalized evidence, canonical receipt hashing, and settlement authority. The quick start, test commands, and limits distinguish demo, local-validator, finalized devnet, and hosted verification status.

### PostgreSQL receipt storage

The receipt API persists envelopes through Drizzle ORM into PostgreSQL. The digest is the primary key, with a lowercase SHA-256 format check and a database check that the JSONB envelope digest agrees with the row key. The application validates both the receipt and rule digests. Concurrent duplicate inserts preserve the first envelope and timestamp. Public demo aliases resolve static fixtures. Receipt storage failures are surfaced separately from missing digests and RPC verification failures.

Runtime access uses a role granted SELECT and INSERT on the receipt table. Schema migrations use separate credentials. Legacy SQLite files can be imported read-only through a transaction that preserves timestamps and validates receipts before inserting them.
