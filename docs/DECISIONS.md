# Resolution Desk decisions

Record material choices with context, options, rationale, consequences, and verification.

## DEC-001 · Exclusive opening boundary

- Date: 2026-12-08
- Context: Draft wording used an inclusive start; prior agreement in this workspace was exclusive.
- Options: Inclusive `[S,C]` vs exclusive opening `(S,C]` with `S < upgradeSlot <= C`.
- Decision: Exclusive opening. Qualifying upgrades satisfy `S < slot <= C` and `S < C`.
- Consequences: All evaluators and fixtures must test `S`, `S+1`, `C`, `C+1`.
- Verification: CP-03 unit tests for the four boundaries; CP-05/06 demos use the same wording.

## DEC-002 · Test-only settlement, no user funds

- Date: 2026-12-08
- Context: Prediction-market products usually imply collateral and payouts.
- Options: Full venue economics vs settlement record only.
- Decision: Baseline market records settlement only. No deposits, payouts, or dispute windows.
- Consequences: UI and docs must not imply executed refunds/payouts unless verified on-chain.
- Verification: Program ABI has no collateral/payout instructions; README limitations section.

## DEC-003 · Verifier comparison is authoritative for discrepancy display

- Date: 2026-12-08
- Context: Resolver retains signing authority and may disagree with evidence.
- Options: Force settlement to match verdict vs allow mismatch and surface it.
- Decision: Allow intentional mismatch. Receipt shows evidence verdict, settlement outcome, and `MATCH`/`MISMATCH`.
- Consequences: DEMO-03 stages a contradiction; mismatch is a success path for honesty, not a bug.
- Verification: CP-05 browser coverage for matching and mismatched outcomes.

## DEC-004 · Toolchain pins (2026-12-08 matrix)

- Date: 2026-12-08
- Context: AGENTS.md selected pins for Node 24, pnpm, Next, Anchor 1.2.2, Agave 4.1.2, Rust 1.100.1.
- Options: Follow published newest vs selected compatibility set.
- Decision: Use the selected pin column from AGENTS.md. Prove install/build/validator gates in CP-01+.
- Consequences: Lockfiles and toolchain files must match pins; drift requires matrix + doc updates.
- Verification: Observed versions recorded in `docs/TESTING.md` at CP-00; clean install gates at CP-01.

## DEC-005 · Market PDA is the v1 anchor trust root

- Date: 2026-12-08
- Context: Rules need a pre-window commitment bound to market and cluster.
- Options: Memo-only attestation, external registry, or on-chain Market PDA.
- Decision: Resolution Desk `Market` PDA is the v1 anchor. Memo may be added later as attestation, not an alternate trust root.
- Consequences: Verifier checks program ownership, PDA derivation, stored fields, and creation record with `created_slot < S`.
- Verification: CP-02 hash binding; CP-04 create_market invariants; CP-05 anchor failure UX.

## DEC-006 · Development runtime is WSL2 Ubuntu

- Date: 2026-12-08
- Context: Host is Windows; Solana/Anchor tooling is installed in WSL.
- Options: Native Windows tooling vs WSL2 for Solana stack and preferred full-stack rehearsal.
- Decision: Run Rust, Anchor, Solana CLI/validator, and preferred web/validator rehearsal in WSL2. Keep pnpm `node_modules` separate across Windows and Linux.
- Consequences: Docs and scripts assume WSL paths; Windows-only pnpm installs are unsupported for the Solana path.
- Verification: CP-00 toolchain probe ran in WSL; CP-01 install/build recorded from the same environment.

## DEC-007 · Receipt storage is local SQLite; chain is source of truth

- Date: 2026-12-08
- Context: Need publish/lookup without hosted DB services.
- Options: Hosted DB, filesystem JSON only, or Node `node:sqlite`.
- Decision: SQLite via Node 24 `node:sqlite` for immutable receipt JSON keyed by digest. Chain remains source of truth for anchors and settlement.
- Consequences: Idempotent re-publish by digest; tests use in-memory/temp DB; no Redis/queue in v1.
- Verification: CP-01/05 storage probes; SQLite version recorded from pinned Node.

## DEC-008 · ESLint 10 with Next plugin peer allowlist

- Date: 2026-12-08
- Context: Selected pin is `eslint@10.16.0`. `eslint-config-next@16.5.1` declares `eslint >=9`, but transitive `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, and `eslint-plugin-react` still advertise peers through ESLint 9 only. FlatCompat against Next configs also failed under ESLint 10 (circular JSON in config validation).
- Options: Downgrade to ESLint 9; disable strict peers; keep ESLint 10 with an explicit allowlist and native Next flat configs.
- Decision: Keep `eslint@10.16.0`. Allow `eslint: "10"` in `pnpm-workspace.yaml` `peerDependencyRules.allowedVersions`. Import `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript` as flat configs scoped to `apps/web`.
- Consequences: `pnpm install --strict-peer-dependencies` succeeds; Next rules run in the root lint gate. Revisit when plugin peers declare ESLint 10.
- Verification: CP-01 `pnpm lint` exit 0 with Next flat configs loaded.

## DEC-009 · Workspace package layout for CP-01

- Date: 2026-12-08
- Context: Need a reproducible skeleton before schemas and programs.
- Options: Single app package vs pnpm workspaces with shared verifier.
- Decision: Root pnpm workspace with `apps/web` (Next.js) and `packages/verifier` (shared library). Verifier package exports built `dist/` for consumers; root `build` compiles verifier before the web app. Turbopack could not resolve TypeScript source files that import `.js` specifier paths.
- Consequences: Root scripts orchestrate lint/typecheck/unit/build; web depends on `workspace:*`; verifier must be built before Next.
- Verification: CP-01/CP-02 install/build/health probes.

## DEC-010 · Domain-separated RFC 8785 hashing

- Date: 2026-12-08
- Context: Rules and receipt cores need deterministic, tamper-evident digests shared by Node and browser.
- Options: JSON.stringify; custom canonicalizer; `canonicalize` (RFC 8785) + Web Crypto SHA-256.
- Decision: UTF-8 of `<domain>\n` + RFC 8785 JSON, hashed with `crypto.subtle.digest("SHA-256")`. Domains: `resolution-desk/rule/v1`, `resolution-desk/receipt/v1`. Persist u64 fields as canonical decimal strings; reject leading zeros and values outside u64.
- Consequences: Field reorder does not change digests; settlement observation is outside the receipt core hash; golden fixture pins expected hex digests.
- Verification: CP-02 unit golden/tamper tests; Playwright `/hash-parity` Node/browser match.

## DEC-011 · Signature paging never proves historical NO

- Date: 2026-12-08
- Context: CP-03 archive collector needs an honest coverage policy for negative verdicts.
- Options: Treat empty/`before`-past-start paging as complete; require explicit block-scan coverage; keep paging for discovery only.
- Decision: Use finalized ProgramData signature paging to discover candidate upgrades only. `completeForNo` stays false unless a later coverage strategy proves the window. Missing bodies, budgets, and rate limits become gaps or `INCONCLUSIVE`.
- Consequences: Later-deploy-without-history yields `INCONCLUSIVE`. State-continuity `NO` (latest deploy ≤ S with post-cutoff snapshot) does not require archive completeness.
- Verification: CP-03 `collect.test.ts` and `evaluate.test.ts` coverage cases.

## DEC-012 · Injected SolanaRpcReader boundary

- Date: 2026-12-08
- Context: Verifier must stay free of UI, wallet, and vendor SDKs while still reading chain data.
- Options: Depend on web3.js Connection inside verifier; define a narrow reader interface.
- Decision: `SolanaRpcReader` + JSON-RPC response parsers live in the verifier. HTTPS transport/adapters belong in app/scripts layers.
- Consequences: Unit tests inject fake readers; live endpoints are opt-in later.
- Verification: CP-03 parse/collect tests; no `@solana/web3.js` in verifier package.json yet.

## DEC-013 · Standalone LiteSVM harness outside Anchor workspace

- Date: 2026-12-08
- Context: Anchor 1.2.2 and LiteSVM 0.18.3 pull incompatible Solana crate graphs; `anchor-litesvm` 0.4 still targets older LiteSVM.
- Options: Force one graph; use `anchor-litesvm`; isolate LiteSVM tests in a standalone crate.
- Decision: Keep `programs/resolution_desk` as the Anchor workspace member. Put lifecycle tests in `tests/program-litesvm` with its own lockfile and raw LiteSVM + manual Anchor discriminators. Build with `anchor build --arch v0` for LiteSVM load compatibility.
- Consequences: `pnpm test:program` builds then runs `cargo test --manifest-path tests/program-litesvm/Cargo.toml`. Validator smoke remains a separate gate.
- Verification: CP-04 seven LiteSVM tests passing.

## DEC-014 · Dark DeFi terminal UI

- Date: 2026-12-08
- Context: CP-05 public surfaces needed a distinctive look that still reads as Solana/DeFi tooling, not a generic marketing template.
- Options: Keep the light green panel theme; purple neon dark mode; void/grid terminal with mint + cyan signals.
- Decision: Void charcoal desk (`#030507`) with subtle grid, Syne / DM Sans / JetBrains Mono, Solana mint `#14F195` and cyan `#5CE1E6` for live signals. Sharp panels, mono digests, status chips for verdict/settlement states. No wallet chrome on visitor routes.
- Consequences: Home, operator, and `/r/[id]` share one shell language; staged mismatch uses a warn banner, not a silent state.
- Verification: Visual review of `/`, `/operator`, `/r/demo`; Playwright receipt-flow coverage.

## DEC-016 · Local validator smoke loads programs at genesis

- Date: 2026-12-08
- Context: `solana program deploy` on Agave 4.1.2 rejected the current platform-tools ELF (`sbpf_version … not enabled`). LiteSVM still needs `anchor build --arch v0`.
- Options: Upgrade Agave; pin older platform-tools; load via `solana-test-validator --bpf-program`.
- Decision: For local create/settle smoke, genesis-load desk + target `.so` with `--bpf-program`. Keep LiteSVM on `--arch v0`. Document both paths in TESTING.
- Consequences: Smoke proves instruction codecs and account lifecycle without runtime deploy. Upgrade-authority demos that need redeploy still need a compatible deploy toolchain.
- Verification: `pnpm test:local-smoke` create + settle signatures recorded in PROGRESS.

## DEC-017 · DEMO-01 Upgrade ix blocked; state NO + LiteSVM cover the gap

- Date: 2026-12-08
- Context: Runtime deploy/upgrade still fails on Agave 4.4.2 with the same SBPF gate; genesis `--bpf-program` disables upgrades.
- Options: Block CP-05; ship partial demo evidence paths; wait on toolchain.
- Decision: Keep DEMO-01 Upgrade-ix as an open gate (`test:local-upgrade-smoke` exits 3). Prove (1) live RPC evidence **NO** for unchanged genesis target via extended `test:local-smoke`, and (2) LiteSVM `in_window_programdata_slot_then_settle` for create→in-window slot→settle shape. JSON-RPC reader + `/api/verify/evaluate` enable operator evidence runs when RPC is configured.
- Consequences: Judges see honest NO vs staged MISMATCH; full Upgrade signature DEMO-01 awaits SBPF pairing.
- Verification: local-smoke verdict NO; LiteSVM 8 tests; evaluate route unit-covered via reader tests.

## DEC-015 · Digest-keyed receipt store; staged mismatch via labeled route

- Date: 2026-12-08
- Context: Settlement observation is outside the receipt core hash, so MATCH and MISMATCH envelopes can share a digest.
- Options: Overwrite settlement on republish; version rows per comparison; keep first digest write and serve staged mismatch from a labeled demo route.
- Decision: SQLite store is idempotent on `receipt_hash` (first envelope wins). Staged DEMO-03 mismatch is served from `/r/demo-mismatch` and clearly labeled.
- Consequences: Operators cannot silently mutate published digests; contradiction demos stay honest.
- Verification: Receipt-store unit tests; Playwright staged-mismatch assertion.

## DEC-018 · Verify the creation record and replay finalized observations

- The live evaluation path uses the configured cluster and program as trust roots and validates the Market commitment and finalized creation transaction. The server can return bounded read observations for the visitor to replay locally. The visitor still relies on the configured RPC provider for chain reads.
- An unchanged deploy at or before the verified anchor and two post-cutoff snapshots support state-backed NO. Changed deployments require qualifying transaction evidence until a complete historical coverage policy is implemented.
- `pnpm` runs with optional `bufferutil` and `utf-8-validate` build scripts disabled. Node 24 and the WebSocket package provide the fallback used by the verified workflow.

## DEC-019 · Build a separate SBPF v3 upgrade payload

The pinned Agave 4.1.2 validator rejected the v0 upgrade payload during simulation. With the target genesis-loaded under an explicit upgrade authority, the same program compiled for SBPF v3 upgraded successfully. Keep the v0 LiteSVM and genesis artifacts and build the v3 upgrade payload into ignored test output. Local validator history supplies the sanitized recorded transaction fixture.

## DEC-020 · Settlement Comparator for the landing page and README

- Selected the Settlement Comparator concept for the public landing page. The two engraved graphite plates show the relationship between evidence and settlement. An amber seam, violet reflections, and a mint demo result establish the visual hierarchy.
- The responsive page renders the headline, actions, and workflow in HTML over dedicated 3D artwork. The artwork, README cover, and comparator mark share the same visual identity.
- The match in the landing hero is a labeled example. Live outcomes and the resolver’s authority are presented on receipt pages.
- Ray-march bevels on the plate solids in a WebGL fragment shader, with procedural material, label textures, and warp-driven vapor. Keep one shared spring simulation for the WebGL and Canvas 2D renders, and preserve the original artwork before canvas initialization. Rate-limit WebGL draws and keep a static reduced-motion pose.
- Keep the chapter layout stable and use chapter positions to blend the pinned diagram. All descriptions stay readable, and reduced motion uses discrete diagram changes. Animate plate fragments and the brand mark on view timelines where supported. Group judging partners, event sponsors, and builder resources in the footer and attribute them to the official hackathon.
- Use the existing demo receipts for the interactive verification gap. The evidence stays fixed across both scenarios so the comparison change is attributable to the staged resolver outcome. Label both as examples and link each choice to its inspectable receipt. Show the comparison first and make the slot timeline optional so the example is understandable without knowing Solana slot terminology.

## DEC-021 · Lead with the receipt disagreement

- The README opens with the staged YES/NO contradiction because it demonstrates what a judge can verify from a public receipt. The matching example and real local rehearsal follow with their evidence sources identified.
- The Settlement Comparator cover and mark carry through to the workflow and architecture diagrams. Chose text-based SVG images for legible rendering and descriptive alternatives in the README. The four screenshots show the actual landing and staged receipt routes at desktop and mobile widths.
- The walkthrough leads into the rule and receipt contracts, component responsibilities, setup, and evidence limits. Chromium captures, image rendering, and repository-relative links were checked.

## DEC-022 · Move receipt storage to PostgreSQL and Drizzle

- PostgreSQL replaces the local SQLite file for runtime storage. Multiple app processes can share one durable receipt store. Drizzle provides typed, parameterized queries and checked-in migrations.
- Keep publication idempotent by digest and use an insert-only runtime role with public reads through the app. Use separate migration credentials and keep both URLs server-side. Solana retains the commitment and settlement records.
- A read-only legacy import preserves existing receipt URLs. The migration applies only to receipt persistence. Demo fixtures continue to open without PostgreSQL.
- Integration and browser checks provision disposable PostgreSQL 18.7 with restricted runtime privileges. The migration was generated with Drizzle Kit 0.31.11, using Drizzle ORM 0.45.4 and postgres.js 3.4.10.

## Transitive dependency advisory fixes

- Override Jayson only under the Solana web3.js v1 client. Jayson 5.1.0 retains the browser client import used by web3.js and drops the vulnerable stream-json and uuid 8 dependencies.
- Override uuid only under the two Solflare SDK packages, using the advisory-patched 11.1.1 release. The existing rpc-websockets uuid 14 dependency is already patched.
- Override esbuild only under the legacy Drizzle loader helper, using the existing 0.25.12 version. Keep the build, wallet, and migration entry points on their existing direct dependency versions.
