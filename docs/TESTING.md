# Resolution Desk testing plan

## Environment

| Item | Observed at CP-00 (2026-12-08) | Status |
| --- | --- | --- |
| OS / WSL | WSL2, distro `Ubuntu-24.04`, guest `Ubuntu 26.04.1 LTS (resolute)`, kernel `6.18.58.1-microsoft-standard-WSL2` | PASS |
| Working directory | `/home/kibi/web3projects/hackathons/solana-hacks/resolution-desk` | PASS |
| Git | Not a git repository | NOT RUN (no `.git`) |
| Node.js | `v24.23.0` via nvm (installed and set as nvm default during CP-00) | PASS |
| pnpm | `12.26.0` via corepack | PASS |
| Rust / Cargo | `rustc 1.100.1 (20ddd0171 2026-11-25)`, matching cargo (updated from 1.99.1 during CP-00) | PASS |
| Solana CLI | `solana-cli 4.1.2` | PASS |
| Local validator | `solana-test-validator 4.1.2` | PASS (binary present; launch smoke NOT RUN) |
| Anchor CLI | `anchor-cli 1.2.2` (avm current) | PASS |
| SBF platform-tools | Cache `~/.cache/solana/v1.57/platform-tools`; `version.md` reports Agave rust/cargo SHAs and `2.1.0` | PASS (recorded; build smoke NOT RUN) |
| `node:sqlite` | `SELECT sqlite_version()` → `3.54.1` under Node `24.23.0` | PASS |
| Playwright Chromium | `@playwright/test@1.65.2`; Chromium installed via `pnpm exec playwright install chromium` in `apps/web` | PASS |
| RPC credentials | None configured for CP-01 health/missing-RPC probes | NOT APPLICABLE |

### Shell preamble for WSL checks

```bash
cd /home/kibi/web3projects/hackathons/solana-hacks/resolution-desk
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use 24.23.0
```

## Root scripts (CP-01)

| Script | Purpose | CP-01 result |
| --- | --- | --- |
| `pnpm install --frozen-lockfile --strict-peer-dependencies` | Clean lockfile install | PASS |
| `pnpm lint` | ESLint + Next flat rules for `apps/web` | PASS |
| `pnpm typecheck` | Verifier + web `tsc --noEmit` | PASS |
| `pnpm test:unit` | Vitest unit suite | PASS — 56 tests / 11 files (CP-03) |
| `pnpm test:integration` | Recorded/synthetic RPC and storage | NOT RUN (passWithNoTests stub) |
| `pnpm test:e2e` | Playwright Chromium hash parity + receipt flow | PASS — 4 tests (hash parity, demo MATCH, staged MISMATCH, operator→visitor publish) |
| `pnpm test:local-smoke` | Validator create → settle → evidence **NO** | PASS — create `56qaiG…`, settle `3LAqka…`, verdict `NO` / `STATE_UNCHANGED_THROUGH_CUTOFF` |
| `pnpm test:local-upgrade-smoke` | Runtime deploy + Upgrade in window (DEMO-01) | BLOCKED — SBPF gate on Agave 4.1.2/4.4.2 (exit 3) |
| `pnpm test:program` | LiteSVM market lifecycle | PASS — **8** tests incl. in-window ProgramData slot then settle |
| `pnpm build` | Verifier `tsc` + Next production build | PASS |
| `pnpm start` | Production server on `127.0.0.1:3000` | PASS (health + missing RPC) |
| `pnpm test:program` / `scripts/test-program.sh` | `anchor build --arch v0` + LiteSVM lifecycle | PASS — 7 tests (CP-04) |
| Disposable `solana-test-validator` smoke | Real slot lifecycle deploy/upgrade/settle | NOT RUN |
| Devnet smoke | Opt-in only | NOT RUN |

## Bootstrap gates

1. Tool versions (this file) — CP-00 recorded.
2. `pnpm install --frozen-lockfile --strict-peer-dependencies`, `lint`, `typecheck`, `test:unit`, `build` — CP-01.
3. `anchor build` + program tests + local validator RPC smoke — CP-04.
4. `pnpm exec playwright install chromium` + browser suite — CP-05.
5. Opt-in authorized devnet rehearsal — CP-06.

## Dependency advisory checks

Run `pnpm install --frozen-lockfile --strict-peer-dependencies` and `pnpm audit --audit-level moderate` with the pinned Node and pnpm versions. When changing the advisory overrides, rerun the production build, the PostgreSQL integration suite, and `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` with a local-cluster build. This exercises the Drizzle loader and the Solana client in the browser.

## Network distinctions

| Mode | Use |
| --- | --- |
| Local validator | Ordinary development, program execution claims, slot lifecycle |
| Recorded / synthetic RPC | Offline unit and integration tests |
| Devnet (opt-in) | Authorized controlled-program rehearsal only |
| Mainnet | Read-only replay at most; not a create/settle demo unless a real pre-window rule exists |

## Fixture provenance rules

- Public fixtures are sanitized: no private keys, seed phrases, or private RPC URLs.
- Label staged contradictions and injected archive failures explicitly. Never mark a mock as live.
- Prefer ignored `test-output/` paths for screenshots/traces; keep a deliberate sanitized fixture manifest for demos.

## Test matrix (by checkpoint)

| Checkpoint | Checks |
| --- | --- |
| CP-00 | Git/tool availability; docs exist; requirement→checkpoint map |
| CP-01 | Clean install, lint, typecheck, unit smoke, build, health route, missing RPC error |
| CP-02 | Golden RFC 8785/SHA-256, reorder, malformed, unsafe integers, Node/browser digest parity |
| CP-03 | Decision table, boundaries, coverage gaps, fixtures for inner/versioned txs |
| CP-04 | create/settle invariants on disposable validator |
| CP-05 | Operator vs visitor Playwright contexts; match/mismatch/pending/unverifiable |
| CP-06 | Live create/upgrade/settle signatures; staged mismatch; late upgrade |
| CP-07 | Clean checkout README path; cumulative applicable suites |

## Demo scenarios

| ID | Pass condition |
| --- | --- |
| `DEMO-01` | In-window upgrade, resolver YES, public `MATCH` |
| `DEMO-02` | Qualifying upgrade then post-cutoff upgrade; history still YES |
| `DEMO-03` | Evidence YES, staged settlement NO → `MISMATCH` |
| `DEMO-04` | Injected missing history → `INCONCLUSIVE` |
| `DEMO-05` | Verified unchanged / full coverage → `NO` |
| `DEMO-06` | Tampered receipt/rule detected before agreement |

## Smoke procedure

1. Apply shell preamble; confirm `node`/`pnpm` pins.
2. `pnpm install --frozen-lockfile --strict-peer-dependencies`
3. `pnpm lint && pnpm typecheck && pnpm test:unit && pnpm build`
4. `pnpm start` then:
   - `curl -i http://127.0.0.1:3000/api/health` → `200` with `ok: true`
   - `curl -i http://127.0.0.1:3000/api/verify` with RPC unset → `503` / `RPC_NOT_CONFIGURED`
   - `curl -s http://127.0.0.1:3000/` includes `Resolution Desk`
5. Confirm verify error text has no secret/token material.

Validator and browser steps are added when those packages/scripts exist.

### Disposable validator and live Chromium

Build the Anchor/LiteSVM artifact and production web app, then install Chromium once.

```bash
pnpm test:program
pnpm build
pnpm --filter @resolution-desk/web exec playwright install chromium
pnpm test:local-smoke
pnpm test:local-upgrade-smoke
```

The first smoke uses a genesis-loaded, already-deployed target. The upgrade variant builds a v3 upgrade payload and requests real in-window and late Loader-v3 upgrades. Both use a fresh ignored ledger, receipt database and local signer, and reserve loopback ports 8899 and 3100 by default. Override only those local ports with `RD_LOCAL_RPC_PORT` and `RD_PLAYWRIGHT_PORT`. The Chromium visitor verifies the exported live receipt and retries a deliberately injected 503. No browser wallet or devnet is used by these scripts.

The recorded integration fixture at `fixtures/local-loader-v3-upgrade.json` is a minimized finalized transaction from the local Agave 4.1.2 rehearsal. It decodes the actual wire format and checks the target pair. The second integration test checks simultaneous publication and persists the first result across database connections. Run both with `pnpm test:integration` after building the verifier.

To exercise browser signing with a local test wallet, build with `NEXT_PUBLIC_SOLANA_CLUSTER=local pnpm build` and run `RD_TEST_BROWSER_OPERATOR=1 pnpm test:local-smoke` on the default RPC port. The injected wallet signs via the disposable test key in the Playwright process. Chromium receives signatures and the public key.

### Settlement Comparator landing page

After `pnpm build`, run `CI=1 RD_PLAYWRIGHT_PORT=3131 pnpm --filter @resolution-desk/web test:e2e landing.spec.ts`. Chromium checks WebGL selection, pointer-controlled contact, reduced motion, an explicit WebGL-disabled fallback, keyboard scenario switching, proof inspection, optional slot timeline, and receipt targets, pinned layout, forward and reverse scroll activation, audience and comparison content, event credits in the footer, and receipt navigation at 390 and 1440 px. Captures are saved as `landing-story.png`.

Build the production app and run `CI=1 RD_PLAYWRIGHT_PORT=3113 pnpm test:e2e landing.spec.ts` to check the landing page at 390 and 1440 px. Chromium verifies the hero image loads, the layout stays within the viewport, keyboard users can reach the workflow, and the demo receipt links open the intended routes. The screenshots are saved under the corresponding Playwright test-results directories.

### Browser settlement transitions

The opt-in operator test publishes a receipt with an evidence verdict of NO for an unchanged target. A separate wallet-free visitor rechecks the live receipt and sees PENDING before settlement. The operator then intentionally signs YES on the disposable validator and the visitor rechecks the same receipt URL. The browser must show MISMATCH, the on-chain YES, the evidence NO, and a matching receipt digest. The operator then publishes a new evaluation of the same rule after settlement. A visitor rechecking the new receipt must see UNVERIFIABLE and the on-chain receipt digest mismatch, even though the outcome and rule checks are available. The test confirms that the original receipt export remains identical. The scripted smoke separately checks the genuine matching path. This test uses a disposable local signer and the injected test wallet.

### Clean web build entry points

From a clean checkout with Node 24.23.0 and pnpm 12.26.0, run `pnpm install --frozen-lockfile --strict-peer-dependencies` at the workspace root. Test `pnpm --dir apps/web run build` before `pnpm run build` so a previously compiled verifier cannot mask a dependency ordering error. The web build compiles the verifier workspace package before starting Next.js. Keep the workspace root and `packages/verifier` in the build checkout.

### CP-07 release candidate checklist

1. Follow the README quick start and release-candidate commands without relying on prior chat context.
2. Confirm `fixtures/demo-manifest.v1.json` lists live vs staged entries and open gates.
3. Run `pnpm db:up` for local receipt storage (or disposable `with-test-postgres` via e2e scripts).
4. Run lint, typecheck, unit, integration, program, build, and e2e. Record counts in `docs/PROGRESS.md`.
5. Opt-in: `pnpm test:devnet-preflight` / `pnpm test:devnet-smoke` only with ignored `.env` credentials.
6. Spot-check `/`, `/r/demo`, `/r/demo-mismatch` for console errors and no leaked API keys in network responses.

## PostgreSQL receipt storage

Set `DATABASE_MIGRATION_URL` in the shell to the schema owner connection and run `pnpm db:migrate`. On the migrated database, grant the pre-created runtime login only the required rights. For example, with runtime login `receipt_writer` and database `resolution_desk`:

```sql
GRANT CONNECT ON DATABASE resolution_desk TO receipt_writer;
GRANT USAGE ON SCHEMA public TO receipt_writer;
GRANT SELECT, INSERT ON TABLE public.receipts TO receipt_writer;
```

Use a separate non-owner runtime login. Start the app with the runtime URL in `DATABASE_URL`.

For a persistent local instance, run `pnpm db:up` (Docker Compose service `postgres`, container `resolution-desk-postgres`, loopback `127.0.0.1:5432`). Defaults match `.env.example`:

- `DATABASE_URL=postgresql://receipt_writer:resolution_desk_local_runtime@127.0.0.1:5432/resolution_desk`
- `DATABASE_MIGRATION_URL=postgresql://postgres:resolution_desk_local_admin@127.0.0.1:5432/resolution_desk`

For the hosted setup, use the same variable names with Neon connection strings and `sslmode=require`. Keep production credentials out of Git.

For a temporary local app without Compose, run `pnpm build` and then `bash scripts/with-test-postgres.sh pnpm start`. Docker is also required for the disposable PostgreSQL wrapper used by `pnpm test:integration`, `pnpm test:e2e`, and the local validator smokes. That wrapper binds to loopback on a free port and removes its database container when the test exits.

To move an existing file, set `DATABASE_URL` to the migrated database and run `pnpm db:import-sqlite /absolute/path/to/receipts.sqlite`. The command reads the original file in read-only mode. A bad row rolls back the import, and repeated imports skip existing digests. Verify a known receipt URL before switching traffic.

### Hosted Vercel and Neon smoke

The [production app](https://resolution-desk-defi.vercel.app/) uses a Neon PostgreSQL database and Solana devnet. The built-in receipts work independently of hosted storage.

1. In Vercel Production, configure the pooled Neon `DATABASE_URL`, Helius devnet `SOLANA_RPC_URL` and `SOLANA_ARCHIVE_RPC_URL`, `SOLANA_CLUSTER=devnet`, and `SOLANA_GENESIS_HASH=EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG`. Browser wallet settings can stay unset for the default public devnet endpoint. Redeploy after updating the environment.
2. Run `pnpm db:migrate` with `DATABASE_MIGRATION_URL` exported from the shell using a schema-owner connection. Use a direct URL when reachable. The initial schema migration was applied through the pooled endpoint after the direct connection timed out. The Vercel runtime only needs receipt read and insert access.
3. Open the deployed landing page and the built-in staged receipt in a private browser. Check that both are accessible without Vercel login or a wallet. Inspect the staged label and the YES/NO mismatch.
4. Fetch the exact digest in the [demo manifest](../fixtures/demo-manifest.v1.json) at `/api/receipts/<digest>`. Expect HTTP 200. Then open `/r/<digest>`, click **Recheck finalized evidence**, and confirm **MATCH** and **receipt digest MATCH**. A green `/api/health` alone does not establish storage or RPC availability.
5. Run the operator flow in a separate browser with an authorized devnet wallet, then recheck its new receipt without a wallet. Keep the test market on devnet.

December 9, 2026 check: landing and staged mismatch passed in Chromium at 1440 × 900 and 390 × 920. The four README images come from those browser views. The exact devnet receipt API returned HTTP 503 with `RECEIPT_STORAGE_UNAVAILABLE`; its hosted browser recheck and the production wallet-extension pass are still open. The restored devnet receipt was validated and read back using the Neon database connection in WSL.

### Devnet and archive preflight

Use the local validator for browser and PostgreSQL checks. The devnet rehearsal needs an owner-authorized funded test signer, a controlled Loader-v3 target, and a devnet RPC endpoint. Before signing, compare the RPC genesis hash against `SOLANA_GENESIS_HASH` and confirm the target and resolver. A Helius key is only needed when choosing Helius as the primary or archive provider. Put the full keyed URL in the server-only `SOLANA_RPC_URL` or `SOLANA_ARCHIVE_RPC_URL`. Keep the browser wallet RPC public and credential-free. Before relying on an archive endpoint, confirm that it reports the same genesis hash and returns a known finalized historical transaction with its body.

### CP-06 read-only command and signing handoff

Run `SOLANA_CLUSTER=devnet pnpm test:devnet-preflight` from a shell with the intended devnet RPC settings. With both RPC URLs unset, the script uses the public devnet endpoint. It compares primary and archive genesis hashes against the public cluster, reads a finalized slot and the configured Resolution Desk program account, and probes a block about one million slots behind the finalized tip. The preflight exits nonzero when the market program is missing even if the archive sample succeeds. One successful historical transaction is evidence of retrieval for that sample. Complete window coverage remains a separate requirement for historical NO.

For the signed run, use an owner-authorized, funded devnet signer and explicit deployment keypair references. Verify their public identities and devnet balances before building transactions. Deploy the Resolution Desk program at the ID in `Anchor.toml` and deploy a separate Loader-v3 target under the designated test upgrade authority. Check both finalized accounts, capture the target ProgramData address, and rerun preflight. Anchor before S, finalize an upgrade in (S,C], wait for cutoff, finalize a second upgrade, then publish and settle against the receipt digest. Record the cluster identity, slot bounds, all four finalized signatures, and the wallet-free browser recheck. Keep release-candidate and mainnet evidence separate from this devnet run.

Opt-in helper: with Desk and smoke-target already deployed and `SOLANA_RPC_URL` set in the ignored root `.env` (Helius or equivalent), run `pnpm test:devnet-smoke`. It preserves disposable Postgres credentials across `.env` load, uses a public `NEXT_PUBLIC_SOLANA_RPC_URL`, and records artifacts under `test-output/devnet-market.*`. Do not put API keys in `NEXT_PUBLIC_*` or commit `.env`.

### Fund and deploy the devnet rehearsal programs

Use a dedicated devnet-only payer and upgrade authority. Keep its keypair outside the repository. Fund only its public address with test SOL. The Solana Foundation web faucet is at <https://faucet.solana.com/>. The public RPC faucet can reject CLI airdrops.

The verified deployment artifact is the `--arch v3` build at `test-output/sbpf-v3/resolution_desk.so`. For this rehearsal use the same build for both distinct program IDs. Verify the deployer balance, cluster genesis, each program’s undeployed status, and the public IDs derived from the intended deployment keypairs before signing. The tested 144,920-byte build takes about 1.12 devnet SOL at peak for two deployments and one temporary buffer, before fees. Plan for at least 1.25 devnet SOL with this artifact.

```bash
(
set -euo pipefail
rpc=https://api.devnet.solana.com
payer="$HOME/.config/solana/resolution-desk-devnet.json"
so="$PWD/test-output/sbpf-v3/resolution_desk.so"
size="$(stat -c %s "$so")"

test "$(solana --url "$rpc" genesis-hash)" = EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
solana --url "$rpc" --commitment finalized balance "$(solana-keygen pubkey "$payer")"

# With sufficient devnet SOL and both program IDs confirmed absent:
for program in resolution_desk smoke-target; do
  identity="target/deploy/$program-keypair.json"
  solana --url "$rpc" --keypair "$payer" --output json program deploy \
    --program-id "$identity" --upgrade-authority "$payer" --max-len "$size" "$so"
done
)
```

Wait for each deployment to finalize before recording the ProgramData addresses and opening a market. If a deployment returns an ambiguous result, inspect the program account and known signature before retrying. Re-run `SOLANA_CLUSTER=devnet pnpm test:devnet-preflight` once the market program is finalized.

Public `api.devnet.solana.com` can rate-limit Loader-v3 buffer writes (`HTTP 429`, `Max retries exceeded`). Prefer a keyed write-capable endpoint in `SOLANA_RPC_URL` for the deploy path. A partial buffer remains reusable: keep the same buffer keypair, compare the on-chain ELF prefix against `test-output/sbpf-v3/resolution_desk.so`, and resume with `solana program deploy --buffer … --use-rpc`. The helper `test-output/cp06-resume-loop.sh` paces resume attempts and records buffer progress under `test-output/devnet-resume.*`. Do not close or recreate the buffer while the matching ELF prefix is intact.
