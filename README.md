<p align="center">
  <img src="apps/web/src/app/icon.png" alt="Resolution Desk logo" width="120" />
</p>

<p align="center">
  <img src="docs/assets/settlement-comparator-cover.webp" alt="Resolution Desk. Check what settled. Graphite Evidence and Settlement plates meet at a glowing seam." width="100%" />
</p>

# Resolution Desk

**Independently checkable Solana prediction-market outcomes.**

Resolution Desk lets anyone verify whether a market’s settlement matches the evidence on Solana — without trusting the operator’s write-up, and without connecting a wallet.

## The problem

Prediction markets on Solana settle on rules that are often informal, late, or hard to re-check:

- The “official” rule may appear after trading has already started.
- Evidence lives in screenshots, Discord threads, or opaque admin tools.
- A visitor cannot recompute the outcome from finalized chain data.
- When the resolver’s settlement disagrees with reality, that disagreement is easy to hide and hard to prove.

Judges, traders, and auditors are left with a trust gap: **settlement authority is visible, but the evidence path is not.**

## What Resolution Desk solves

Resolution Desk turns settlement into a **receipt you can open and re-run**.

1. **Commit the rule first.** Before the market window opens, the operator anchors an immutable rule on-chain (market type, target program, slot window, cluster identity).
2. **Derive a verdict from finalized Solana evidence.** After close, the verifier reads Loader-v3 program state and history and decides `YES`, `NO`, `PENDING`, `INVALID_RULE`, or `INCONCLUSIVE` — preserving uncertainty when coverage is incomplete.
3. **Publish a tamper-evident receipt.** The receipt includes the full rule, rule hash, evidence checks, and a domain-separated SHA-256 digest (RFC 8785 canonical JSON).
4. **Compare settlement honestly.** The authorized resolver still signs the outcome. The receipt shows `MATCH` or `MISMATCH` against the evidence verdict. Disagreement is a first-class, reproducible result — not a bug to paper over.

Visitors verify without a wallet. Operators keep signing authority. The gap between “what happened on chain” and “what the market settled” becomes public and checkable.

## The gap it bridges

| Today | With Resolution Desk |
| --- | --- |
| Rules arrive late or off-chain | Rule hash anchored **before** the opening slot |
| Evidence is narrative | Verdict from **finalized** accounts and transactions |
| Settlement is take-it-or-leave-it | Settlement compared to evidence (`MATCH` / `MISMATCH`) |
| Re-checking needs insider tools | Wallet-free receipt anyone can recompute |
| Incomplete history silently becomes “no” | Missing coverage stays **`INCONCLUSIVE`** |

First market type: **`program_upgrade_in_window`** — did a specific already-deployed Loader-v3 program receive a successful upgrade after opening slot `S` and at or before cutoff `C`?

## How it works

```mermaid
flowchart LR
  subgraph Commit["1. Pre-window"]
    R[Rule JSON] --> H[Rule hash]
    H --> M[Market PDA on Solana]
  end

  subgraph Evidence["2. After cutoff"]
    RPC[Finalized RPC reads] --> V[Shared verifier]
    M --> V
    V --> D{Verdict}
  end

  subgraph Publish["3. Receipt"]
    D --> Rec[Receipt core + digest]
    Rec --> Store[Published receipt]
  end

  subgraph Compare["4. Settlement"]
    Res[Resolver signs settle] --> S[On-chain outcome]
    Store --> Cmp[Compare]
    S --> Cmp
    Cmp --> Out[MATCH / MISMATCH / PENDING]
  end
```

Full component diagrams, trust boundaries, and evidence flow: **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)**  
Project intent for evaluators: **[docs/LETTER_OF_INTENT.md](./docs/LETTER_OF_INTENT.md)**

<p align="center">
  <img src="docs/assets/resolution-desk-architecture.jpg" alt="Resolution Desk architecture" width="100%" />
</p>

## Architecture (summary)

```mermaid
flowchart TB
  subgraph Clients["Clients"]
    Op[Operator wallet flow]
    Vis[Wallet-free visitor]
  end

  subgraph Web["apps/web — Next.js"]
    UI[Create / review / receipt UI]
    API[Route handlers]
    Facade[Bounded same-origin RPC facade]
    DB[(SQLite receipt store)]
  end

  subgraph Verifier["packages/verifier"]
    Sch[Zod schemas]
    Hash[RFC 8785 + SHA-256]
    Load[Loader-v3 decode]
    Eval[Evidence decision table]
  end

  subgraph Chain["Solana"]
    Prog[resolution_desk program]
    PDA[Market PDA]
    Tgt[Target Program / ProgramData]
  end

  Op --> UI
  Vis --> UI
  UI --> API
  API --> DB
  API --> Facade
  UI --> Verifier
  API --> Verifier
  Facade --> Chain
  Eval --> Load
  Eval --> Sch
  Hash --> Sch
  Op --> Prog
  Prog --> PDA
  Eval -.-> Tgt
```

| Layer | Role |
| --- | --- |
| **Verifier** | Pure TypeScript library: validate rules/receipts, hash digests, decode Loader-v3 accounts/instructions, evaluate evidence |
| **Web app** | Operator workflow, public receipt page, receipt storage, server-side RPC keys |
| **On-chain program** | Immutable rule commitment + single-use test-market settlement |
| **RPC** | Finalized reads only for verdicts; archive path is bounded and failure-aware |

## Local workflow

The operator console builds the canonical rule and commits its digest on chain. Save the displayed rule JSON and finalized creation signature to resume after the cutoff. Evaluate the anchored market, publish the receipt, then use its digest when the resolver settles. The public receipt offers a wallet-free recheck that fetches finalized RPC records from the configured service and runs the verifier in the browser.

## Demo honesty

The product is designed so demos stay truthful:

- **Genuine local path** — use the disposable validator smoke for create, evidence evaluation, receipt publication, settlement, and wallet-free recheck. The upgrade variant exercises an in-window upgrade and a later overwrite. The published receipt can still verify the earlier YES.
- **Staged mismatch** — evidence says `YES`, resolver settles `NO`; UI shows `MISMATCH`
- **Incomplete history** — missing archive range yields `INCONCLUSIVE`, not a fake `NO`

Test markets record settlement only. No user funds, payouts, or dispute windows in the baseline.

## Quick start

Requires **WSL2 Ubuntu** for Solana/Anchor work (and preferred full-stack rehearsal).

```bash
cd /home/kibi/web3projects/hackathons/solana-hacks/resolution-desk
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use 24.23.0

pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm build
pnpm start
```

Open [http://127.0.0.1:3000/](http://127.0.0.1:3000/).

```bash
pnpm test:unit      # verifier + web unit tests
pnpm test:program   # Anchor build + LiteSVM lifecycle
pnpm --filter @resolution-desk/web exec playwright install chromium
pnpm test:e2e                  # offline demo and browser hash parity
pnpm test:local-smoke          # unchanged target on a disposable validator
pnpm test:local-upgrade-smoke  # in-window and post-cutoff upgrade rehearsal
```

For manual operation, copy `.env.example` to `apps/web/.env.local` and set the server RPC URL, cluster and genesis hash. Set `NEXT_PUBLIC_SOLANA_CLUSTER=local` before building for the default local wallet endpoint, or set a public wallet RPC URL without credentials. Private RPC endpoints belong in `SOLANA_RPC_URL` and `SOLANA_ARCHIVE_RPC_URL`. A separate archive endpoint must report the same genesis hash.

## Project layout

```text
apps/web/                 Operator + public receipt UI
packages/verifier/        Shared schemas, hashing, evidence engine
programs/resolution_desk/ Anchor rule commitment + settle
tests/program-litesvm/    Program invariant tests
docs/                     Specs, architecture, letter of intent, assets
```

## Scope boundaries

- One market type for the baseline: Loader-v3 `program_upgrade_in_window`
- Controlled local/devnet programs for the full lifecycle
- Mainnet is read-only replay unless a real pre-window rule already exists
- No real-money trading, payouts, or public production deployment in v1

## Further reading

- [docs/LETTER_OF_INTENT.md](./docs/LETTER_OF_INTENT.md) — intent for judges and evaluators
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — system, lifecycle, and trust boundaries
- [docs/SPECS.md](./docs/SPECS.md) — schemas, verdicts, RPC contracts
- [docs/DECISIONS.md](./docs/DECISIONS.md) — why key design choices were made
- [docs/TESTING.md](./docs/TESTING.md) — exact commands and environment notes
- [AGENTS.md](./AGENTS.md) — contributor / agent operating guide
