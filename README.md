# Resolution Desk

Independently checkable Solana prediction-market outcomes. Operators commit a rule before the trading window, review finalized evidence after close, and publish a receipt. Anyone can open the receipt without a wallet, re-run the checks, and compare the evidence-supported verdict with on-chain settlement.

## What works today

| Capability | Status |
| --- | --- |
| Living docs (`docs/`) and agent contract (`AGENTS.md`) | Available |
| pnpm workspace: `apps/web`, `packages/verifier` | Available |
| Intro page, `/api/health`, missing-RPC `/api/verify` error | Available |
| `pnpm lint` / `typecheck` / `test:unit` / `build` / hash-parity e2e | Passing on WSL pins |
| Rule/receipt Zod schemas + RFC 8785 / SHA-256 digests | Available (`packages/verifier`) |
| Evidence evaluator (Loader-v3, decision table, injected RPC collect) | Available (`packages/verifier`) |
| Anchor `resolution_desk` program + LiteSVM lifecycle tests | Available (`pnpm test:program`) |
| Disposable validator full rehearsal | Not started |
| Operator UI / public receipt workflow | Not started (next: CP-05) |
| Local validator demo / devnet rehearsal | Not started |

## Scope

- Market type: `program_upgrade_in_window` (Loader-v3, already deployed).
- Complete lifecycle uses a program you control on local validator or authorized devnet.
- Test market records settlement only — no user funds, payouts, or dispute windows.
- Mainnet: read-only replay at most; not a create/settle demo unless a real pre-window rule exists.

## Quick start (WSL)

```bash
cd /home/kibi/web3projects/hackathons/solana-hacks/resolution-desk
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use 24.23.0

pnpm install --frozen-lockfile --strict-peer-dependencies
pnpm lint
pnpm typecheck
pnpm test:unit
pnpm build
pnpm start
# optional browser digest parity (after once: cd apps/web && pnpm exec playwright install chromium)
pnpm test:e2e
# Anchor program + LiteSVM invariants (WSL; builds SBPF v0)
pnpm test:program
```

Then open `http://127.0.0.1:3000/`. Health: `http://127.0.0.1:3000/api/health`. Hash parity page: `/hash-parity`.

Pinned toolchain: Node `24.23.0`, pnpm `12.26.0`, Rust `1.100.1`, Solana/Agave `4.1.2`, Anchor `1.2.2`. Keep Windows and Linux `node_modules` separate.

## Configuration

Copy `.env.example` to `.env.local` (never commit secrets):

| Variable | Purpose |
| --- | --- |
| `SOLANA_RPC_URL` | Primary JSON-RPC HTTPS endpoint |
| `SOLANA_CLUSTER` | Explicit cluster label (`local`, `devnet`, …) |
| `SOLANA_GENESIS_HASH` | Expected genesis hash for that cluster |
| `SOLANA_ARCHIVE_RPC_URL` | Server-only archival reads |
| `RECEIPT_DB_PATH` | SQLite path for published receipts (later) |

With RPC unset, `GET /api/verify` returns `503` and `RPC_NOT_CONFIGURED` without leaking credentials.

## Evidence labels

| Label | Meaning |
| --- | --- |
| Local | Disposable validator or loopback app |
| Devnet | Authorized live rehearsal with controlled programs |
| Mainnet read-only | Replay/history without create/settle claims |
| Recorded | Sanitized fixtures / synthetic RPC |
| Staged | Intentional mismatch or injected failure for demo honesty |

## Docs

- [`AGENTS.md`](./AGENTS.md) — agent operating guide and checkpoint playbook
- [`docs/SPECS.md`](./docs/SPECS.md) — requirements, schemas, RPC/UX contracts
- [`docs/DECISIONS.md`](./docs/DECISIONS.md) — material decisions
- [`docs/TESTING.md`](./docs/TESTING.md) — commands, versions, matrix
- [`docs/PROGRESS.md`](./docs/PROGRESS.md) — checkpoint ledger

## Limitations

- No in-repo HTTPS RPC transport yet (tests inject `SolanaRpcReader`).
- LiteSVM covers program invariants; disposable validator rehearsal is still open.
- Operator/public receipt UI is not started yet.
- Git is not initialized in this worktree.
- Public deployment, real-money markets, and mainnet writes are out of baseline.
