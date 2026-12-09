# Architecture — Resolution Desk

<p align="center">
  <img src="assets/resolution-desk-architecture.jpg" alt="Resolution Desk architecture overview" width="100%" />
</p>

This document describes how Resolution Desk turns a pre-window rule, finalized Solana evidence, and resolver settlement into a wallet-free, independently checkable receipt.

## Hosted demo

Vercel serves the Next.js UI and Node route handlers. Neon hosts the PostgreSQL receipt store, and the server reads Solana devnet through the configured primary and archive RPC URLs. The operator wallet uses a public devnet endpoint for signing and sending. Wallet-free receipt visitors stay on the same-origin verification API. The program and test-market records are on devnet. See the [hosted checks](TESTING.md#hosted-vercel-and-neon-smoke) for current deployment evidence.

## System context

```mermaid
flowchart LR
  Op[Operator] -->|signs create / settle| Chain[Solana]
  Op -->|publishes receipt| Web[Web app]
  Vis[Visitor - no wallet] -->|opens receipt URL| Web
  Web -->|bounded RPC facade| RPC[Solana JSON-RPC]
  Web -->|validate / hash / evaluate| Ver[Verifier library]
  Ver -->|decode Loader-v3 + history| RPC
  Chain -->|Market PDA rule hash + settlement| Web
```

## Core lifecycle

```mermaid
sequenceDiagram
  participant Op as Operator
  participant Prog as resolution_desk program
  participant Ver as Verifier
  participant Store as Receipt store
  participant Vis as Visitor

  Op->>Prog: create_market (rule hash, window, target)
  Note over Prog: created_slot must be before opening S
  Op->>Ver: evaluate after cutoff C
  Ver-->>Op: verdict + checks + coverage gaps
  Op->>Store: publish receipt core + digest
  Op->>Prog: settle (YES/NO + receipt hash)
  Vis->>Store: fetch receipt by id/digest
  Vis->>Ver: recompute hashes and checks
  Vis-->>Vis: MATCH / MISMATCH / PENDING / UNVERIFIABLE
```

## Component view

```mermaid
flowchart TB
  subgraph apps_web["apps/web"]
    UI[Operator + public receipt UI]
    API[Route handlers]
    Facade[Same-origin RPC facade]
    DB[(PostgreSQL receipts)]
  end

  subgraph packages_verifier["packages/verifier"]
    Sch[Zod rule/receipt schemas]
    Hash[RFC 8785 + domain SHA-256]
    Load[Loader-v3 account/ix decode]
    RpcParse[JSON-RPC response parsers]
    Eval[Evidence decision table]
    Collect[Bounded archive collector]
  end

  subgraph programs["programs/resolution_desk"]
    Create[create_market]
    Settle[settle]
    Market[Market PDA]
  end

  UI --> API
  API --> DB
  API --> Facade
  UI --> packages_verifier
  API --> packages_verifier
  Collect --> RpcParse
  Collect --> Load
  Collect --> Eval
  Eval --> Hash
  Eval --> Sch
  Create --> Market
  Settle --> Market
```

## Trust boundaries

| Boundary | What is trusted | What is not |
| --- | --- | --- |
| Visitor browser | Local recompute of published receipt + verifier logic | Operator commentary, private RPC keys, wallet prompts |
| Web server | Receipt storage, env-held RPC URLs, request bounds | Ability to rewrite an already-published receipt digest |
| On-chain Market PDA | Immutable rule hash, window, resolver, settlement once | Correctness of resolver’s YES/NO vs evidence |
| Verifier library | Deterministic schemas, hashes, decision table | Live network availability or complete archive coverage |

## Evidence path (v1 market type)

Market type: `program_upgrade_in_window`

1. Validate rule structure, cluster genesis, and pre-window anchor.
2. Require finalized context beyond cutoff `C` for final verdicts; otherwise `PENDING`.
3. Confirm Loader-v3 Program ↔ ProgramData linkage for the target.
4. Search finalized ProgramData history for successful `Upgrade` instructions on the exact target pair with `S < slot <= C`.
5. If a qualifying upgrade is found → `YES`.
6. If state continuity shows no in-window change through a post-cutoff snapshot → `NO` (state-backed).
7. If later lifecycle change exists but history coverage cannot be proven → `INCONCLUSIVE`.

Signature paging discovers candidates. It does **not** alone prove a historical `NO`.

## Data artifacts

| Artifact | Location of truth | Notes |
| --- | --- | --- |
| Rule | Published with receipt; hash on Market PDA | Canonical JSON before hashing |
| Receipt core | PostgreSQL JSONB by digest + public JSON | Settlement observation excluded from core hash |
| Settlement | Market PDA | Single-use; may intentionally mismatch evidence |
| Evidence references | Inside receipt checks | Signatures/slots retained even if later upgrades overwrite state |

## Deployment shape (baseline)

- One Node runtime (Next.js) and a PostgreSQL instance for receipt storage
- No required Redis, worker queue, hosted DB service, or vendor gRPC/WebSocket dependency for v1
- Devnet writes are opt-in and use disposable signers outside the repo

## Related docs

- [SPECS.md](./SPECS.md) — schemas, verdicts, RPC contracts
- [DECISIONS.md](./DECISIONS.md) — material design choices
- [LETTER_OF_INTENT.md](./LETTER_OF_INTENT.md) — project intent for evaluators
- [TESTING.md](./TESTING.md) — how to run verification locally
