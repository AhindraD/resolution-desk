# Resolution Desk progress ledger

## Checkpoint board

| Checkpoint | Status |
| --- | --- |
| CP-00 · Baseline | `VERIFIED` |
| CP-01 · Reproducible skeleton | `VERIFIED` |
| CP-02 · Rule and receipt library | `VERIFIED` |
| CP-03 · Evidence evaluator | `VERIFIED` |
| CP-04 · Local settlement | `VERIFIED` |
| CP-05 · End-to-end workflow | `VERIFIED` |
| CP-06 · Devnet rehearsal | `VERIFIED` |
| CP-07 · Release candidate | `VERIFIED` |

## Requirement coverage map

| ID | Mapped checkpoints | Current evidence |
| --- | --- | --- |
| `RD-01` | CP-02, CP-04, CP-05 | Finalized Market PDA and creation transaction checked against canonical rule |
| `RD-02` | CP-03, CP-05, CP-06 | Recorded Loader-v3 upgrade fixture and disposable validator with late overwrite |
| `RD-03` | CP-02, CP-05 | Node/browser hash parity and wallet-free replay of finalized RPC observations |
| `RD-04` | CP-04, CP-05 | Finalized resolver, outcome, receipt digest and slot displayed on recheck |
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

### CP-05 · Live receipt verification

- Status: `IN_PROGRESS`
- Baseline: `f5a28b4` (clean)
- Requirement IDs: RD-01–RD-06.
- Changed files: verifier RPC parsing and evidence collector/evaluator; web anchor validation, transaction builders, receipt store, operator and visitor flows; Anchor ProgramData validation; disposable validator and Chromium smoke; SQLite and recorded fixture integration tests.
- Targeted: `pnpm exec vitest run packages/verifier/src/evidence` — PASS, 18 tests / 3 files.
- Cumulative: `pnpm install --frozen-lockfile --strict-peer-dependencies --offline` — PASS against the available pnpm store. `pnpm typecheck`, `pnpm lint`, `pnpm build` and `git diff --check` — PASS. `pnpm test:unit` — PASS, 70 / 16 files. `pnpm test:integration` — PASS, 2 / 2 files. `pnpm test:program` — PASS, Anchor build and 9 LiteSVM lifecycle tests. `CI=1 RD_PLAYWRIGHT_PORT=3102 pnpm test:e2e` — PASS, 4 tests, 2 live tests gated to the disposable validator.
- `pnpm test:local-upgrade-smoke` — PASS on Agave 4.1.2 with SBPF v3 (platform tools v1.57). Initial v0 runtime upgrade attempt failed with the SBPF feature message. The v3 run published a YES receipt after a later upgrade and passed the wallet-free Chromium recheck.
- Local artifact directory: `test-output/local-market.JISrJi`. Receipt `8108bf7ffbe00422eafbd64d608e66732cbf5e1cd3c6259824d9bf3f906b3b06`.
- Finalized local signatures: create `2qWLwkv2jA1YLsZq9BQ4aA5HnM9efe5MqAwMiV5bPJLFhabpiG9EsSsC98d7qZSiWwRtF8Msxr2f3r5Yq97kcYtr`; in-window upgrade `4eTcrgeREKzgFUqLkWi5JKEu6GC8JsWVGvHHnNwxCCFKMfhX5D2VC4TWS6LhTFPxbmUgrPmRDCoxAScT2Y5HrRra`; late upgrade `o9a6eDatY6k4zPJKsgu81tewWYHK4msRbMERrEbtfnvWSmUrLb1vaVBGdTsLHijhncMM3vJKCg13gkE4x1W5eKJ`; settle `2MwgGjbmHyq6XCsQXEsZoquhYW5yuBKTuk1oVMmjDhhG5T8bBYN4SVjeD2wgsCuk58mzeeAZjRY6sqMmftRktni6`. Recorded fixture `fixtures/local-loader-v3-upgrade.json` contains only relevant public transaction data. Generated Anchor IDL matches the checked-in web IDL.
- Unchanged-target rehearsal: `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build` and `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` — PASS. Finalized create and settle, published `NO` receipt, and 2 Chromium tests. Artifacts in `test-output/local-market.kQy6Th`.
- Final v3 recheck with the previously built payload: `RD_UPGRADE_SO=$PWD/test-output/sbpf-v3/resolution_desk.so pnpm test:local-upgrade-smoke` — PASS. Artifacts and Chromium screenshot under `test-output/local-market.7uoSbB`. Receipt `65c830220c213eea8515af6a2c6bfe3b31994a10990b81cb88383ca17286e8cf`. A repeat browser recheck with transaction bodies withheld showed `INCONCLUSIVE` / `UNVERIFIABLE`.
- Browser: wallet-free live verdict and settlement comparison, keyboard activation and retry after injected 503. The opt-in operator browser test connected an injected test wallet, signed both real local transactions, published the computed receipt, and verified it in a separate visitor context. The upgrade harness used the scripted signer against the production app's unsigned builders.
- Known gaps: complete historical absence remains conservative; the remaining CP-05 UI matrix, physical wallet extension rehearsal, authorized devnet rehearsal, and clean-checkout release checks remain open.

### CP-05 · Plain-language proof comparison

- Status: `IN_PROGRESS`. Requirement: RD-05. Keep the comparison layout and improve first-glance comprehension.

### CP-05 · Interactive settlement example

- Status: `VERIFIED` for this landing-page slice. Baseline: `538b719`. Requirement: RD-05.
- Replaced the static verification gap cards with a receipt-backed comparison, an anchored slot timeline, and rule, evidence, and settlement inspection controls. The match and staged mismatch share the same example evidence and link to their corresponding receipts.
- Initial `pnpm build` failed (exit 1) because stricter optional prop types rejected explicit undefined fixture fields. Corrected the prop contract.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), `pnpm test:integration` (2 tests), `CI=1 RD_PLAYWRIGHT_PORT=3130 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (3 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3130 pnpm test:e2e` (7 passed, 2 live tests gated). Verified keyboard switching, proof detail, and receipt destinations at 390 px and 1440 px.

### CP-05 · WebGL comparator and footer credits

- Status: `VERIFIED` for this landing-page slice. Baseline: `51e521d`. Requirement: RD-05.
- Added a WebGL ray-marched scene for beveled plates, pointer-linked reflections, seam vapor, and impact sparks. Kept the shared spring, Canvas 2D fallback, still artwork, reduced-motion pose, and pause behavior. Moved the event sponsors, judging partners, and resources to the footer.
- Initial fallback setup used a worker-only Playwright option inside a group. The runner rejected it (exit 1). Replaced it with a page-level WebGL availability override. Repeated Chromium runs exposed a frame-boundary bug where a tiny positive gap could stop the simulation before contact. Keep integrating while the gap is positive and the plates still have velocity.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), `pnpm test:integration` (2 tests), `CI=1 RD_PLAYWRIGHT_PORT=3129 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts --repeat-each=2` (6 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3129 pnpm test:e2e` (7 passed, 2 live tests gated).
- Reviewed the WebGL scene at 390 px and 1440 px and generated a local motion preview from Chromium frames. Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Judging partner credits

- Status: `VERIFIED` for this landing-page slice. Baseline: `b0a372c`. Requirement: RD-05.
- Replaced sponsor cards with the main-track judging partners listed by the event: World, Phoenix, Solflare, and Phantom. Kept the builder resources.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), `pnpm test:integration` (2 tests), `CI=1 RD_PLAYWRIGHT_PORT=3128 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3128 pnpm test:e2e` (6 passed, 2 live tests gated). Chromium verified all four partner links at 390 and 1440 px.

### CP-05 · Scroll narrative and hackathon credits

- Status: `VERIFIED` for this landing-page slice. Baseline: `4c7548b`. Requirement: RD-05.
- The diagram stays pinned as four stable chapters scroll, with continuous forward and reverse blending and a reduced-motion snap. Swapped pixel art for assembling verification components. Added an animated closing mark, icon links, and event sponsor and resource credits. Refined hero contact with shorter physics steps, searing spark trails, and rising vapor.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), and `pnpm test:integration` (2 tests).
- PASS (exit 0): `CI=1 RD_PLAYWRIGHT_PORT=3127 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests) and `CI=1 RD_PLAYWRIGHT_PORT=3127 pnpm test:e2e` (6 passed, 2 live tests gated). Reviewed the pinned diagram in Chromium motion frames and the full landing capture. Browser captures: `apps/web/test-results/landing-Settlement-Comparator-landing-page-at-*/landing-story.png`.
- Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Landing product story

- Status: `VERIFIED` for this landing-page slice. Baseline: `3f6cce8`. Requirement: RD-05.
- Kept the comparator hero and replaced the sections beneath it. Added the verification gap, four selectable diagrams with corresponding copy, pixel-art audience cards, a responsive comparison table, and footer links for docs and ecosystem tooling.
- Initial targeted Chromium run failed (exit 1) because the operator link appeared in both header and audience card. Scoped the check to the header occurrence.
- Final PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), `pnpm test:integration` (2 tests), `CI=1 RD_PLAYWRIGHT_PORT=3126 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3126 pnpm test:e2e` (6 passed, 2 live tests gated).
- Reviewed full-page Chromium captures and confirmed all comparison columns fit at 390 px. Captures: `apps/web/test-results/landing-Settlement-Comparator-landing-page-at-*/landing-story.png`.
- Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Procedural comparator hero

- Status: `VERIFIED` for this landing-page slice. Baseline: `839d8e8`. Requirement: RD-05.
- Replaced clipped bitmap animation with a Canvas 2D scene, pointer-driven spring separation and reflections, impact sparks, and a static reduced-motion pose. The artwork remains a progressive fallback.
- Initial `pnpm build` failed (exit 1) on an unchecked observer entry. The initial targeted Chromium run failed (exit 1) when it sampled the short impact flash. Guarded the observer entry and verified the collision count instead.
- Final PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), `pnpm test:integration` (2 tests), `CI=1 RD_PLAYWRIGHT_PORT=3124 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3124 pnpm test:e2e` (6 passed, 2 live tests gated). Reviewed the 390 px and 1440 px Chromium captures and generated a local motion preview from browser frames.
- Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Plate collision and scroll walkthrough

- Status: `VERIFIED` for this landing-page slice. Baseline: `17c98b0`. Requirement: RD-05.
- Split the hero artwork into two moving layers and added a contact spark and scan. Walkthrough disclosures follow scroll direction and support manual toggling. Receipt cards unfold on entry where supported.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), and `pnpm test:integration` (2 tests).
- PASS (exit 0): `CI=1 RD_PLAYWRIGHT_PORT=3122 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests) and `CI=1 RD_PLAYWRIGHT_PORT=3122 pnpm test:e2e` (6 passed, 2 live tests gated). Checked scroll direction, manual controls, reduced motion, and console output at both widths. Reviewed the contact frame in `test-output/motion-frames/017.png`.
- Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Expandable landing walkthrough

- Status: `VERIFIED` for this landing-page slice. Baseline: `7a6de2c`, clean worktree. Requirement: RD-05.
- Updated the landing markup and styles, Chromium checks, and living docs. Added four independent animated disclosures and two example receipt cards.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), and `pnpm test:integration` (2 tests).
- PASS (exit 0): `CI=1 RD_PLAYWRIGHT_PORT=3121 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests), and `CI=1 RD_PLAYWRIGHT_PORT=3121 pnpm test:e2e` (6 passed, 2 live tests gated). Reviewed desktop and mobile expanded layouts from `apps/web/test-results/landing-Settlement-Comparator-landing-page-at-*/walkthrough.png`.
- Next: resume CP-06 devnet rehearsal when the deploy path is ready.

### CP-05 · Animated Settlement Comparator

- Status: `VERIFIED` for this landing-page slice. Baseline: `29d4281`, clean worktree. Requirement: RD-05.
- Changed the hero markup and CSS, landing browser tests, and the living docs. The existing graphite plates ease into place, an amber scan crosses the artwork, and the demo match pulses. Reduced-motion visitors see the steady composition.
- PASS (exit 0): `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70 tests), and `pnpm test:integration` (2 tests).
- PASS (exit 0): `CI=1 RD_PLAYWRIGHT_PORT=3120 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts` (2 tests) and `CI=1 RD_PLAYWRIGHT_PORT=3120 pnpm test:e2e` (6 passed, 2 live tests gated). Reviewed 390 px and 1440 px captures under `apps/web/test-results/landing-Settlement-Comparator-landing-page-at-*`. Browser tests checked both motion preferences, receipt navigation, and console errors.
- Next: continue the devnet rehearsal under CP-06 when the deploy path is ready.

### CP-05 · Settlement Comparator landing page

- Status: `VERIFIED` for the landing-page slice.
- Baseline: `f5a28b4` plus existing uncommitted CP-05 work.
- Requirements: RD-03, RD-05.
- Implemented the approved Settlement Comparator at `/` with responsive HTML, keyboard-accessible navigation to the receipt and workflow, and a labeled demo verdict. Added matching README cover and app icon.
- Changed files: `apps/web/src/app/page.tsx`, `settlement-comparator.module.css`, `settlement-comparator.webp`, `icon.png`, `globals.css`, shared `AppShell.tsx`, `apps/web/e2e/landing.spec.ts`, README and living docs. README cover is `docs/assets/settlement-comparator-cover.webp`.
- Checks: `pnpm lint`, `pnpm typecheck`, `pnpm build`, and `git diff --check` PASS. `pnpm test:unit` PASS (70 tests), `pnpm test:integration` PASS (2 tests).
- Browser: `CI=1 RD_PLAYWRIGHT_PORT=3113 pnpm test:e2e` PASS (6 tests, 2 live tests gated). Landing checks at 390 and 1440 px cover hero loading, keyboard workflow navigation, receipt destinations and browser errors. Screenshots are under `apps/web/test-results/landing-Settlement-Comparator-landing-page-at-*`.
- Program and live network checks: NOT APPLICABLE to this visual slice.

### CP-05 · Judge-facing README

- Status: `VERIFIED` for the README slice. The README and presentation assets are present in `f84e97f`.
- Requirements: RD-03, RD-05. README leads with the staged contradiction, highlights actual desktop and mobile UI, and retains protocol, architecture, and local rehearsal details.
- Changed files: `README.md`, `docs/assets/{receipt-flow,system-architecture}.svg`, and four desktop/mobile landing and receipt WebP screenshots. The visual deliverables and evidence labels are also recorded in `docs/SPECS.md` and DEC-021 in `docs/DECISIONS.md`.
- Verification: Captured the built app in Chromium on local port 3114 at 1440 × 900 and 390 × 920. Both routes loaded at both sizes with no browser console errors. `git diff --check` passed. README section anchors and repository file links resolved, and the SVG and WebP assets decoded and rendered. App and chain regressions are NOT APPLICABLE to this documentation slice.

### CP-05 · Browser settlement transitions

- Status: `VERIFIED` for the browser settlement transitions. Baseline: `f35176a`.
- Requirements: RD-03, RD-04, RD-05.
- Changed files: `apps/web/e2e/operator-signing.spec.ts`, `docs/SPECS.md`, `docs/TESTING.md`, and this ledger.
- Local targeted check: `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build` and `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` exited 0. Both Chromium tests passed. A separate wallet-free visitor saw PENDING, then MISMATCH on the same receipt after the resolver intentionally signed YES against evidence NO. The receipt digest still matched. The independent scripted smoke verified the genuine matching path.
- Evidence: `test-output/local-market.dVOzFm`. Finalized scripted create `3ogLtpA26dAKfra87qCsYAmTRQRKz3x8rvCvkxxzq7WAbJcKsXtDStQsW6cowu8TXdk8DnzXbZw6BEvqNvUQsnXB`, settle `3Uir2ZHeFstxnxhUpT8omtJPopjtx2qYyAoYeXeryGCvTq4DAkw9jS9PyNzfGgt1bgr9WTGqiRidsUsXvKQdz5Dy`, receipt `c58b0f71c442b4c68c9148998179a8f5d09b065812f0483d5da1bc5569a42565`.
- Cumulative: `pnpm lint`, `pnpm typecheck`, `git diff --check`, `pnpm test:unit` (70), `pnpm test:integration` (2), and `CI=1 RD_PLAYWRIGHT_PORT=3115 pnpm test:e2e` (6 passed, 2 gated) passed. Devnet NOT RUN.

### CP-05 · Clean web build entry point

- Status: `VERIFIED` for the build entry-point fix. Baseline: `9c66892`.
- Requirement: RD-05. Ensure the web package can build from a frozen workspace install before verifier artifacts exist.
- Changed files: root and web `package.json`, README, testing notes, and this ledger.
- Verification: In `test-output/clean-build.dA20kF`, a clean `pnpm install --frozen-lockfile --strict-peer-dependencies --offline` passed. The original `pnpm --dir apps/web run build` failed with exit 1 and 11 Turbopack errors for `@resolution-desk/verifier`. With the new scripts, `pnpm --dir apps/web run build` and `pnpm run build` both exited 0. `CI=1 RD_PLAYWRIGHT_PORT=3116 pnpm test:e2e` passed 6 tests with 2 validator cases gated.

### CP-05 · PostgreSQL receipt store

- Status: `VERIFIED` for the PostgreSQL storage slice. Baseline: `0fbfc9d`. Implementation commit: `ab21631`.
- Requirements: RD-03, RD-05, RD-06.
- Acceptance: Keep digest-based publication and lookup, run migrations separately, exercise database constraints and least-privilege credentials on PostgreSQL, and preserve existing SQLite receipts through a transactional import.
- Changed files: web receipt store, database schema and migration, receipt routes, migration and import commands, test wrappers and coverage, environment template, README, and living docs.
- PASS: `pnpm install --frozen-lockfile --strict-peer-dependencies` and `pnpm db:generate` (migration generated, then no schema drift). PostgreSQL 18.7, Drizzle ORM 0.45.4, Drizzle Kit 0.31.11, postgres.js 3.4.10.
- PASS: `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70), `pnpm test:integration` (2), `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm run build`, and `CI=1 RD_PLAYWRIGHT_PORT=3117 pnpm test:e2e` (6 passed, 2 gated). Integration verified rollback, concurrent idempotent publication, digest constraints, and runtime UPDATE/DELETE denials.
- PASS: the `pnpm db:import-sqlite` CLI imported one fixture row and skipped it on retry. Browser-independent probes confirmed the static demo works without PostgreSQL and the receipt index reports an explicit 503 without a configured database.
- PASS: `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` (2 Chromium tests). The scripted NO receipt was `a40e4d1bacec93405540190f9d5c15754825c84e14e2e6a8c57ae8e5b45da2db`. The browser also observed PENDING and the intentionally signed MISMATCH. Artifacts: `test-output/local-market.mTxXL8`.
- PASS: `RD_UPGRADE_SO=$PWD/test-output/sbpf-v3/resolution_desk.so pnpm test:local-upgrade-smoke`. The in-window upgrade remained verifiable after the late upgrade. Chromium verified the receipt and exercised incomplete history. Published receipt `bd8f142759bb0080522003a5095cb367d38eba7b7f24ead3b3dda5ab1f54cae1`. Artifacts: `test-output/local-market.iXE8bm`.
- Deployment cutover: NOT RUN. No non-test PostgreSQL target was provided. DEC-022 supersedes the original SQLite runtime baseline.

### CP-05 · Receipt digest mismatch browser check

- Status: `VERIFIED` for the digest mismatch browser case. Baseline: `a2732fa`.
- Requirements: RD-03, RD-04, RD-05.
- Acceptance: Publish a second, independently valid receipt for the same market after real local settlement. The visitor sees UNVERIFIABLE and the explicit digest mismatch. The original receipt remains intact.
- PASS: `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build` and `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` (2 Chromium tests). The second receipt kept the same rule and NO evidence but had a different valid digest. The recheck showed UNVERIFIABLE, the explicit digest mismatch, and the original on-chain digest. The original receipt export remained identical, with only two wallet signatures in the test. Artifact directory: `test-output/local-market.ZHHr6u`.
- PASS: `git diff --check`, `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70), `pnpm test:integration` (2), and `CI=1 RD_PLAYWRIGHT_PORT=3119 pnpm test:e2e` (6 passed, 2 gated). Devnet NOT RUN.

### CP-06 · Read-only devnet preflight

- Status: `VERIFIED` for the read-only preflight slice. CP-06 remains `IN_PROGRESS`. Baseline: `4494f9f`.
- Requirements: RD-01, RD-02, RD-05, RD-06.
- Changed files: `scripts/devnet-preflight.mjs`, `package.json`, testing notes, and this ledger.
- PASS: `SOLANA_CLUSTER=devnet pnpm test:devnet-preflight` read public devnet genesis `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG` and finalized slot `530934527`. `getBlock` and `getTransaction` returned a consistent finalized transaction body for slot `529934527`, signature `LEHPfYNxWp2apYKW6u5wcVzuLFA2gZ9YqbnoAEuuM3dCj9Ad6kTHgMZXDgSiSsYuDJTXmpBstJBVBKQbH5rXbY2`. This was a public devnet archive sample, not a Resolution Desk upgrade or proof of complete history.
- Deployment readiness: FAIL. The probe exited 1 because Resolution Desk `AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp` was absent. A separate finalized `solana program show` also found the local test target `Gu45kNgK4nLpVBrhHCbZKCBzxQe3H5FyjnLyMJfiUTf` absent. The local deployment files derive those public IDs and the SBPF v3 artifact exists.
- PASS: `pnpm lint` and `git diff --check`. Signed devnet and browser checks: NOT RUN. Requires an owner-authorized, funded devnet deployer and a controlled deployed target.

### CP-06 · Deployer funding and fresh deployment rehearsal

- Status: `IN_PROGRESS`. Baseline: `e274572`.
- Requirements: RD-01, RD-02, RD-05.
- Prepared a dedicated devnet-only signer outside the repo (mode 600). Public address: `8pQhmSXNs21c1jn8GFbR1WPmVHFE2EUTefa4myAopEze`. The devnet balance was 0 SOL and the public CLI airdrop request for 1.25 test SOL was rejected. No signed devnet transaction was submitted.
- Read-only funding estimate: `solana --url https://api.devnet.solana.com rent` reported 0.373614475 SOL for 144,965 bytes of ProgramData, 0.373593875 SOL for a 144,957-byte buffer, and 0.0004223 SOL for a 36-byte Program account. Two deployments and one temporary buffer require approximately 1.12 SOL at peak before fees. Use 1.25 devnet SOL as the funding target for the current artifact.
- PASS: deployed both 144,920-byte SBPF v3 programs from scratch on a disposable local validator with a distinct local payer and `--max-len 144920`. An initial check queried finalized state too soon and was retried with a bounded finality wait. Both executable Loader-v3 accounts were then visible at finalized commitment.
- Local deploy signatures: Desk `265WbGiwaCkwSgUvooSiHeDBj7Q66gD6K26Fe8K4HWp8BJJZsWXPYGouHkzWig7DKNhT3zmrpNhzW14w2NCZbmJB`, target `3bRZeb1gqXCt8XNVZZtMzT6TNvrduLDmz2Qds16WHCebc6JDkEk6Rpz6KHd5fYSPFHrwRSsA2eCJgBEaRrQhABmd`. Local artifacts: `test-output/devnet-deploy-dry-run.I9jBs1`. Devnet deploy: NOT RUN, awaiting test SOL.

### CP-06 · Funded devnet deployment attempt

- Status: `IN_PROGRESS`. Baseline: `6fe3cb7`. Requirements: RD-01, RD-05, RD-06.
- PASS: `solana --url https://api.devnet.solana.com --commitment finalized balance 8pQhmSXNs21c1jn8GFbR1WPmVHFE2EUTefa4myAopEze` reported 3 devnet SOL before submission. The dedicated keypair had mode 600. Cluster genesis and both deployment identities matched, and a finalized account read found both program IDs absent before the attempt.
- FAIL: The Resolution Desk `solana program deploy --use-rpc` attempt did not report a signature or success. Public devnet RPC returned HTTP 429 for status checks. Stopped the stalled retry process, retaining the upload buffer signer for recovery. No target deployment was attempted.
- Evidence: `test-output/devnet-deploy.OvlbG7`. Public Ankr devnet required an API key. After cooldown, public devnet RPC confirmed at finalized slot 530937913 that both program accounts remained absent. The payer had 2.626305525 devnet SOL. The Loader-v3 buffer `BFhx1Ann8r32Ktae283prvRHQDvt1rSfiHkxbt9qayQo` held 0.373614475 devnet SOL. A read-only comparison found 48,921 bytes different from the local 144,920-byte ELF. The buffer is partial and reusable with the retained signer. Signed market rehearsal NOT RUN.
- Before retrying, read the finalized Resolution Desk program and saved buffer on a devnet endpoint with available capacity. If the program already finalized, verify its authority and continue with the target. If a compatible buffer exists, resume using that same buffer signer.

### CP-06 · Resolution Desk program finalized on public devnet

- Status: `IN_PROGRESS`. Baseline: `1e42793`. Requirements: `RD-01`, `RD-05`, `RD-06`.
- Resumed the retained Loader-v3 buffer `BFhx1Ann8r32Ktae283prvRHQDvt1rSfiHkxbt9qayQo` against `test-output/sbpf-v3/resolution_desk.so` with paced `solana program deploy --buffer … --use-rpc` retries on `https://api.devnet.solana.com`. Buffer ELF prefix advanced from ~14,168 → ~143,698 matching bytes across attempts, then finalized.
- PASS: finalized Resolution Desk program `AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp`. ProgramData `3WXBybyyvfZJ1JeWSA7NZVMq5shb52FmDKrCEdTu8Ht7`. Authority `8pQhmSXNs21c1jn8GFbR1WPmVHFE2EUTefa4myAopEze`. Last deployed slot `530991248`. Data length `144920`. Artifacts: `test-output/devnet-resume.fESZf8`.
- PASS: `SOLANA_CLUSTER=devnet pnpm test:devnet-preflight` — genesis `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`, finalized slot `530991429`, executable Desk program, archive sample signature `5ET7isskWX757NjEo5h46tVoh5NafFhvutFMcAVWFoDq8vHWfuMyaKyZD59iNE7Li9RL9nKSMDP2wbQvR7o59yBd`.
- Smoke-target deploy and signed create/upgrade/settle rehearsal: IN PROGRESS / NOT RUN.

### CP-06 · Smoke-target finalized via Helius RPC

- Status: `IN_PROGRESS`. Baseline: `1e42793`. Requirements: `RD-01`, `RD-05`, `RD-06`.
- Loaded owner-provided `SOLANA_RPC_URL` from local ignored `.env` (host `devnet.helius-rpc.com`, api-key present, value not recorded). Genesis matched public devnet `EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`.
- PASS: smoke-target `Gu45kNgK4nLpVBrhHCbZKCBzxQe3H5FyjnLyMJfiUTf` finalized on attempt 1 through retained buffer `H4WFnb99pGpbAJf7Uh8Hm72jsLnvJ5jaaQ3S8ViGWvWo`. ProgramData `Bcd87s959LJydmp9FKrYWzQwoQRU4DBovK7rWz8WgQdK`. Authority `8pQhmSXNs21c1jn8GFbR1WPmVHFE2EUTefa4myAopEze`. Last deployed slot `531009997`. Artifacts: `test-output/devnet-target.EIIHsR`.
- Public-RPC target loop previously failed/killed (`Max retries exceeded`, exit 15). Helius write path completed in ~19s.
### CP-06 · Signed Helius create/upgrade/settle rehearsal

- Status: `VERIFIED`. Baseline: `1e42793`. Requirements: `RD-01`–`RD-06`.
- Added `scripts/devnet-market-smoke.sh` (loads ignored `.env` `SOLANA_RPC_URL`, disposable Postgres, production web). Extended `local-market-smoke.mjs` with configurable windows/retries and longer live-receipt recheck timeout.
- PASS: `bash scripts/devnet-market-smoke.sh` (exit 0). RPC host `devnet.helius-rpc.com` (api-key not recorded). Artifacts: `test-output/devnet-market.V4MKmF`.
- Finalized create `BignbEsyygAJsEgNBiB94BAD522gu56Exd5pwjSMtxTSSPJtBaihoFNvzfun1F93JPKfrQ9CVHa9DTLhargrpZs`
- In-window upgrade `2y9w8Z5fJ2WhP3dN5s6xNqEQVATsroKghPbe9WCQcr4zowAJh4GqsprBuJjrwjktM1yhShM7aHg7sLgoGPmzFC6P`
- Late upgrade `2xqUQ49oAxcfGFQns4fq9shdtp9heJAfhUdaprZk6inadmscHAyTTzSjiiNPgtfKViac7H3NhPWvKCQAHCuWeHky`
- Settle `5sZkQJoqkVqaBdcRcqLvESZzvZ3eiA8rMmUw4tAie3T5Y6K1RdCocH439cshMDYaCVwi2zUwsThPytLWTaA25e6U`
- Published receipt `8e74f814b84891ce971557eb2b2144d6a029560e5d15c6700d2c2cda0689ef94`
- PASS: Chromium `live-receipt.spec.ts` (1) — wallet-free retry, MATCH, staged incomplete-history INCONCLUSIVE path.
- Earlier attempts: receipt storage wiped by `.env` (fixed); Playwright 5s recheck timeout on Helius (raised); transient `EVALUATION_UNAVAILABLE` 503 (retried).

### CP-05 · Board close-out and local Docker Postgres

- Status: `VERIFIED` for the CP-05 board. Baseline: `d2439b1`. Requirements: `RD-03`, `RD-05`, `RD-06`.
- Marked CP-05 `VERIFIED` after local validator/browser slices, landing demo matrix, and the verified CP-06 Helius rehearsal. Remaining clean-checkout and fixture-manifest work stays under CP-07. Physical wallet extension rehearsal remains optional/out of automated gates.
- Added persistent local Postgres via `docker-compose.yml` + `pnpm db:up` (`scripts/postgres-up.sh`). Documented local and future hosted `DATABASE_URL` / `DATABASE_MIGRATION_URL` placeholders in `.env.example`. Filled empty `DATABASE_*` entries in the ignored root `.env` with the local Docker defaults.
- PASS: `pnpm db:up` (exit 0) after mounting Postgres 18 at `/var/lib/postgresql`. Migrations applied; `receipt_writer` granted SELECT/INSERT. Container `resolution-desk-postgres` on `127.0.0.1:5432`.

### CP-07 · Release candidate fixture manifest and reverify

- Status: `VERIFIED` for the release-candidate docs and cumulative reverify. Baseline: `abe3bf4`. Requirements: `RD-05`, `RD-06`.
- Board: CP-00–CP-07 `VERIFIED`. Local Docker Postgres healthy (`resolution-desk-postgres`).
- PASS (exit 0): `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (**70**), `pnpm test:integration` (**2**), `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build`, `CI=1 RD_PLAYWRIGHT_PORT=3140 pnpm test:e2e` (**7 passed**, **2 gated**), `pnpm test:program` (**9** LiteSVM), `SOLANA_CLUSTER=devnet pnpm test:devnet-preflight`.
- Tools observed: Node `24.23.0`, pnpm `12.26.0`, rustc/cargo `1.100.1`, solana `4.1.2`, anchor `1.2.2`.
- Deliverables: `fixtures/demo-manifest.v1.json`, README release-candidate section, TESTING CP-07 checklist. Manifest open gates: hosted Postgres cutover, physical wallet extension, incomplete-history absence proof.
- Known gaps (documented, not blocking this RC slice): no separate disposable clean-worktree clone was created this turn; RC commands were run on the current checkout after a clean `git status`.

### Hosted preview and README refresh

- Status: `VERIFIED` for the deployed preview captures. Hosted real receipt verification remains open. Baseline: `9cb261b`. Requirements: RD-03, RD-05, RD-06.
- PASS (exit 0): `pnpm build`. Checked deployed landing and staged mismatch at 1440 × 900 and 390 × 920 in Chromium. Both URLs returned HTTP 200 and both sizes fit without browser errors. The four captures use `docs/assets/*-live.webp`; the previous previews remain in place.
- PASS: Direct Neon inspection verified the migrated receipt table and the restored receipt digest. FAIL for production lookup: `GET /api/receipts/<demo-manifest-digest>` returned HTTP 503, `RECEIPT_STORAGE_UNAVAILABLE`, while `/api/health` returned HTTP 200. The initial capture attempt for the real receipt could not reach its content. The README captures the staged receipt and links to the evidence manifest for finalized devnet history.
- Updated the README, architecture, specs, testing guide, and demo manifest to reflect the hosted deployment and remaining checks.

### Dependency advisory cleanup

- Status: `VERIFIED`. Requirement: RD-06.
- Baseline audit reported five moderate advisories. Scoped overrides update Jayson to 5.1.0, remove stream-json, update Solflare's uuid to 11.1.1, and update the legacy Drizzle helper to esbuild 0.25.12.
- Initial `pnpm install --strict-peer-dependencies` regenerated the graph and exited 1 on preexisting Solana codec TypeScript peer ranges. The locked graph passed `pnpm install --frozen-lockfile --strict-peer-dependencies` in the main checkout and the same command with `--offline` in a fresh archived checkout.
- PASS (exit 0): `pnpm audit --audit-level moderate` (zero known vulnerabilities), `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` (70), `pnpm test:integration` (2 with PostgreSQL migration), `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build`, and `CI=1 RD_PLAYWRIGHT_PORT=3144 pnpm test:e2e` (7 passed, 2 live tests gated).
- PASS (exit 0): `RD_TEST_BROWSER_OPERATOR=1 RD_PLAYWRIGHT_PORT=3145 pnpm test:local-smoke`. The local validator settled a market, and both the injected-wallet operator and wallet-free visitor Chromium checks passed. Evidence: `test-output/local-market.ESVXjP`.

### Social link preview metadata

- Status: `VERIFIED` for local typecheck. Live X/Twitter unfurl pending redeploy.
- Requirement IDs: `RD-05` (shareable demo surface)
- Changed files:
  - `apps/web/src/app/layout.tsx` — `metadataBase`, Open Graph, Twitter `summary_large_image`
  - `apps/web/public/og.png` — 1200×630 preview from settlement-comparator cover
  - `.env.example` — `NEXT_PUBLIC_SITE_URL`
- Exact commands, exit codes, test counts:
  - `ffmpeg` crop/scale cover → `apps/web/public/og.png` — PASS
  - `pnpm --filter @resolution-desk/web typecheck` — PASS (exit 0)
- Browser or live checks: NOT RUN until Vercel redeploy. After deploy, confirm `/og.png` and `og:*` / `twitter:*` meta tags, then refresh the X card cache with a fresh post or card validator.
- Next action: Redeploy the web app, then verify the production receipt-store connection and wallet-free remotes as before.

## Next action

Redeploy so X can unfurl `https://resolution-desk-defi.vercel.app/`. Then verify the production receipt-store connection and rerun the wallet-free devnet recheck on Vercel. The local baseline checkpoint track remains complete.
