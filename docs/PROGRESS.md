# Resolution Desk progress ledger

## Checkpoint board

| Checkpoint | Status |
| --- | --- |
| CP-00 · Baseline | `VERIFIED` |
| CP-01 · Reproducible skeleton | `VERIFIED` |
| CP-02 · Rule and receipt library | `VERIFIED` |
| CP-03 · Evidence evaluator | `VERIFIED` |
| CP-04 · Local settlement | `VERIFIED` |
| CP-05 · End-to-end workflow | `IN_PROGRESS` |
| CP-06 · Devnet rehearsal | `NOT_STARTED` |
| CP-07 · Release candidate | `NOT_STARTED` |

## Requirement coverage map

| ID | Mapped checkpoints | Current evidence |
| --- | --- | --- |
| `RD-01` | CP-02, CP-04, CP-05 | Anchor create_market + LiteSVM pre-window create |
| `RD-02` | CP-03, CP-05, CP-06 | Decision table + collector unit tests; live archive smoke later |
| `RD-03` | CP-02, CP-05 | Rule/receipt schemas + domain-separated digests; Node/browser golden parity |
| `RD-04` | CP-04, CP-05 | LiteSVM settle + duplicate/unauthorized/early rejected |
| `RD-05` | CP-05, CP-06, CP-07 | Demo matrix documented |
| `RD-06` | CP-01, CP-03, CP-05 | Missing-RPC path returns readable `RPC_NOT_CONFIGURED` without secrets |

---

### CP-00 · Baseline and operating contract

- Status: `VERIFIED`
- Baseline commit or starting worktree: No git repository. Worktree contained only `AGENTS.md` at start.
- Requirement IDs: Documentation baseline for `RD-01`–`RD-06` (no implementation yet)
- Changed files:
  - `docs/SPECS.md` (created)
  - `docs/PROGRESS.md` (created)
  - `docs/TESTING.md` (created)
  - `docs/DECISIONS.md` (created)
  - `README.md` (created)
- Exact commands, exit codes, test counts:
  - `git status` → not a git repository — NOT RUN for commit capture
  - Tool probes after pin alignment: Node `24.23.0`, pnpm `12.26.0`, rustc `1.100.1`, solana/`solana-test-validator` `4.1.2`, anchor `1.2.2`, `node:sqlite` `3.54.1` — PASS
- Evidence paths and finalized transaction signatures: none
- Browser or live checks: NOT APPLICABLE
- Known gaps: no git history; no application packages yet (closed by CP-01)
- Next action: CP-01 skeleton

---

### CP-01 · Reproducible skeleton

- Status: `VERIFIED`
- Baseline commit or starting worktree: Still no git repository (uncommitted worktree)
- Requirement IDs: `RD-06` (config/error hygiene); workspace foundation for later RDs
- Changed files:
  - Root: `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `tsconfig.base.json`, `eslint.config.mjs`, `vitest.config.ts`, `vitest.integration.config.ts`, `.nvmrc`, `.gitignore`, `.env.example`, `README.md`
  - `packages/verifier/**`
  - `apps/web/**`
  - Docs: `docs/PROGRESS.md`, `docs/TESTING.md`, `docs/DECISIONS.md`, `docs/SPECS.md` (layout already planned)
- Exact commands, exit codes, test counts:
  - `pnpm install --frozen-lockfile --strict-peer-dependencies` → exit 0 — PASS
  - `pnpm lint` → exit 0 — PASS (Next flat configs scoped to `apps/web`)
  - `pnpm typecheck` → exit 0 — PASS
  - `pnpm test:unit` → exit 0 — **7 passed** (2 files) — PASS
  - `pnpm build` → exit 0 — PASS
  - `pnpm start` + `curl` health → `200` `{"ok":true,"service":"resolution-desk","verifier_version":"1.0.0"}` — PASS
  - `curl` verify with RPC unset → `503` `RPC_NOT_CONFIGURED` — PASS
  - Home HTML includes `Resolution Desk` — PASS
  - `@solana/web3.js` lockfile major check — NOT APPLICABLE (dependency not introduced yet)
  - Playwright e2e / validator — NOT RUN
- Evidence paths and finalized transaction signatures: none on-chain; local HTTP probes only
- Browser or live checks: curl against production server; interactive browser NOT RUN
- Known gaps, cause, and affected acceptance criteria:
  - No git init/remote yet — owner workflow pending
  - Chromium not installed — CP-05
  - Schemas/hashing not implemented — CP-02
- Next action: Start **CP-02 · Rule and receipt library** — Zod schemas, RFC 8785 canonicalization, domain-separated SHA-256, golden vectors, Node digest tests (browser parity follows).

---

### CP-02 · Rule and receipt library

- Status: `VERIFIED`
- Baseline commit or starting worktree: Still no git repository
- Requirement IDs: `RD-03` (tamper-evident receipt core); supports `RD-01` hashing binding
- Changed files:
  - `packages/verifier/src/**` (schemas, encoding, canonical hash, window)
  - `packages/verifier/fixtures/golden-v1.json`
  - `packages/verifier/scripts/gen-golden.mjs`
  - `apps/web/src/app/hash-parity/page.tsx`
  - `apps/web/e2e/hash-parity.spec.ts`
  - Docs updates under `docs/` and `README.md`
- Exact commands, exit codes, test counts:
  - `pnpm lint` → 0 — PASS
  - `pnpm typecheck` → 0 — PASS
  - `pnpm test:unit` → 0 — **21 passed** (5 files) — PASS
  - `pnpm build` → 0 — PASS
  - `pnpm exec playwright install chromium` (from `apps/web`) → 0 — PASS
  - `pnpm test:e2e` → 0 — **1 passed** (Node/browser digest parity) — PASS
- Evidence paths and finalized transaction signatures:
  - Golden fixture: `packages/verifier/fixtures/golden-v1.json`
  - Rule hash: `80cd06c8be883aee51b578b665d0eeef473fb6887e19aca50a02c682cdc06da0`
  - Receipt hash: `dfa8f235d1c04109db767f351101661b63ce994bc4e1eaca5fea6dba3db020dd`
- Browser or live checks: Playwright Chromium `/hash-parity` matches golden digests — PASS
- Known gaps, cause, and affected acceptance criteria:
  - Market PDA derivation helper not implemented yet (schema validates address shape only)
  - No evidence evaluator yet — CP-03
- Next action: **CP-03 · Evidence evaluator**

---

### CP-03 · Evidence evaluator

- Status: `VERIFIED`
- Baseline commit or starting worktree: `352557c` then CP-03 commits on `main` (ahead of origin)
- Requirement IDs: `RD-02`, `RD-06` (bounded reads / retryable failures)
- Changed files:
  - `packages/verifier/src/loader/**`
  - `packages/verifier/src/rpc/**`
  - `packages/verifier/src/evidence/**`
  - `packages/verifier/src/index.ts`
  - `scripts/run-gates.sh`
  - docs updates
- Exact commands, exit codes, test counts:
  - `scripts/run-gates.sh` (`pnpm test:unit && typecheck && lint`) → exit 0
  - Unit tests: **56 passed** / 11 files
- Evidence paths and finalized transaction signatures: synthetic/fake RPC only (no live archive yet)
- Browser or live checks: NOT RUN for archive; prior hash-parity e2e unchanged
- Known gaps, cause, and affected acceptance criteria:
  - No HTTPS JSON-RPC transport adapter in-repo yet (injected `SolanaRpcReader` only)
  - Full historical `NO` via block-scan coverage policy still deferred; paging alone cannot prove `completeForNo`
  - Sanitized real mainnet upgrade fixture not checked in yet
- Next action: **CP-04 · Local settlement** (Anchor program + disposable validator)

---

### CP-04 · Local settlement

- Status: `VERIFIED` (LiteSVM invariants). Disposable `solana-test-validator` end-to-end still open for later smoke.
- Baseline commit: `865ac88` scaffold, then LiteSVM harness commits
- Requirement IDs: `RD-01`, `RD-04`
- Changed files:
  - `programs/resolution_desk/**`
  - `tests/program-litesvm/**`
  - `scripts/test-program.sh`
  - `package.json` (`test:program`)
  - docs
- Exact commands, exit codes, test counts:
  - `anchor build --arch v0` → exit 0
  - `cargo test --manifest-path tests/program-litesvm/Cargo.toml` → **7 passed**
- Evidence paths and finalized transaction signatures: LiteSVM only (no validator signatures yet)
- Browser or live checks: NOT APPLICABLE
- Known gaps:
  - Full disposable validator rehearsal (deploy/upgrade target, real slot wait) still open
  - IDL client wiring in the web app not started
- Next action: **CP-05 · End-to-end workflow** (or validator smoke if preferred before UI)

---

### CP-05 · End-to-end workflow (partial)

- Status: `IN_PROGRESS`
- Baseline commit: `3f89755` UI foundation → store/API → receipt/operator pages
- Requirement IDs: `RD-03`, `RD-04`, `RD-05` (partial), `RD-06`
- Changed files:
  - `apps/web/src/app/globals.css`, `layout.tsx`, `page.tsx`
  - `apps/web/src/components/{AppShell,StatusChip,ReceiptView}.tsx`
  - `apps/web/src/lib/{receipt-store,demo-receipt}.ts` + unit tests
  - `apps/web/src/app/api/receipts/**`
  - `apps/web/src/app/operator/page.tsx`, `apps/web/src/app/r/[id]/page.tsx`
  - `apps/web/e2e/receipt-flow.spec.ts`
  - docs decisions/specs/progress
- Exact commands, exit codes, test counts:
  - `pnpm test:unit` → **58 passed** / 12 files — PASS
  - `pnpm --filter @resolution-desk/web typecheck` → exit 0 — PASS
  - `pnpm --filter @resolution-desk/web build` → exit 0 — PASS
  - `pnpm --filter @resolution-desk/web test:e2e` → **4 passed** — PASS
- Evidence paths and finalized transaction signatures: golden fixture digests only (no on-chain create/settle from UI yet)
- Browser or live checks: Playwright Chromium operator/visitor contexts — PASS
- Known gaps:
  - Live create/settle against disposable validator still open (tx builders + wallet UI landed; need funded local rehearsal)
  - Live RPC re-verify on receipt page not yet (browser hash recompute + market decode API only)
  - Full accessibility / keyboard audit still open
- Next action: Local validator rehearsal — deploy program, create/upgrade target, operator sign create+settle, refresh receipt comparison

### CP-05 · Operator tx builders (this slice)

- Status: `IN_PROGRESS` (builders + wallet UI verified offline)
- Requirement IDs: `RD-01`, `RD-04`, `RD-06`
- Changed files: `apps/web/src/lib/desk/**`, `apps/web/src/app/api/markets/**`, operator wallet provider/UI, IDL check-in, Solana client deps
- Exact commands, exit codes, test counts:
  - `pnpm test:unit` → **64 passed** / 14 files — PASS
  - `pnpm --filter @resolution-desk/web build` → exit 0 — PASS
  - `pnpm test:e2e` → **4 passed** — PASS
  - `POST /api/markets/create-tx` without RPC → `503 RPC_NOT_CONFIGURED` — PASS
- Browser or live checks: wallet provider scoped to `/operator` only; visitor `/r/*` unchanged
- Next action: validator smoke with real signatures

### CP-05 · Local validator create/settle smoke

- Status: `VERIFIED` for create→settle path (upgrade-in-window still open)
- Requirement IDs: `RD-01`, `RD-04`
- Changed files: `scripts/local-market-smoke.{sh,mjs}`, `package.json` (`test:local-smoke`)
- Exact commands, exit codes, test counts:
  - `pnpm test:local-smoke` → exit 0 — PASS
  - create_market sig `2h4JfZfEoXonH4Y49CQppZ8PvNmAoS3xqZqVmu4bdUGPj18pV4uQbbQ2JTEcNNFFcMSSzUpcR1Ei2rYbdC2BuP97`
  - settle sig `531XWn8cUJqRStxoFfv4GTqfs5rMjyzd4b6GL9sjK7J6iQJVgmwsLS5qyURbni9wuFhYcMcMgPAbyx2ndy5eQYho`
- Notes: Runtime `solana program deploy` hits SBPF feature gates on Agave 4.1.2; smoke loads `.so` via validator `--bpf-program`. LiteSVM still uses `anchor build --arch v0`.
- Next action: Wire receipt page to read market settlement; optional in-window upgrade demo on validator

### CP-05 · Evidence evaluate + DEMO-05 local smoke

- Status: `VERIFIED` for JSON-RPC evaluate + unchanged-target **NO**; DEMO-01 Upgrade ix `BLOCKED` (DEC-017)
- Requirement IDs: `RD-02`, `RD-05` (partial)
- Changed files:
  - `apps/web/src/lib/desk/json-rpc-reader.ts` (+ tests)
  - `apps/web/src/app/api/verify/evaluate/route.ts`
  - operator Evaluate control
  - `scripts/local-market-smoke.*` evidence step
  - LiteSVM `in_window_programdata_slot_then_settle`
  - docs DEC-017
- Exact commands, exit codes, test counts:
  - `pnpm test:unit` → **66 passed** — PASS
  - `pnpm test:program` → **8 passed** — PASS
  - `pnpm test:local-smoke` → exit 0, verdict **NO** — PASS
  - `pnpm test:local-upgrade-smoke` → exit 3 BLOCKED — recorded
  - `pnpm test:e2e` → **4 passed** — PASS
- Next action: CP-06 prep / resolve SBPF pairing for DEMO-01 Upgrade ix

## Next action

**CP-06 prep** or unblock DEMO-01 Upgrade ix (Agave ↔ platform-tools SBPF pairing).
