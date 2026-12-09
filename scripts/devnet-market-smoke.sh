#!/usr/bin/env bash
# Opt-in signed CP-06 rehearsal on owner-funded devnet via SOLANA_RPC_URL from .env.
set -euo pipefail

export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
# shellcheck disable=SC1091
if [[ -f "$HOME/.nvm/nvm.sh" ]]; then
  # shellcheck source=/dev/null
  source "$HOME/.nvm/nvm.sh"
  nvm use 24.23.0 >/dev/null
fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ "${RD_TEST_POSTGRES_READY:-0}" != 1 ]]; then
  exec bash "$ROOT/scripts/with-test-postgres.sh" bash "$ROOT/scripts/devnet-market-smoke.sh" "$@"
fi

# Preserve disposable Postgres URLs from with-test-postgres.sh when present.
saved_database_url="${DATABASE_URL:-}"
saved_migration_url="${DATABASE_MIGRATION_URL:-}"

# shellcheck disable=SC1091
set -a
source "$ROOT/.env"
set +a

if [[ -n "$saved_database_url" ]]; then
  export DATABASE_URL="$saved_database_url"
fi
if [[ -n "$saved_migration_url" ]]; then
  export DATABASE_MIGRATION_URL="$saved_migration_url"
fi

rpc="${SOLANA_RPC_URL:?Set SOLANA_RPC_URL in .env}"
payer="${RD_DEVNET_PAYER:-$HOME/.config/solana/resolution-desk-devnet.json}"
desk_kp="$ROOT/target/deploy/resolution_desk-keypair.json"
target_kp="$ROOT/target/deploy/smoke-target-keypair.json"
so="${RD_UPGRADE_SO:-$ROOT/test-output/sbpf-v3/resolution_desk.so}"
app_port="${RD_PLAYWRIGHT_PORT:-3125}"
mkdir -p "$ROOT/test-output"
run_dir="$(mktemp -d "$ROOT/test-output/devnet-market.XXXXXX")"

desk="$(solana-keygen pubkey "$desk_kp")"
target="$(solana-keygen pubkey "$target_kp")"
payer_pub="$(solana-keygen pubkey "$payer")"
test "$payer_pub" = 8pQhmSXNs21c1jn8GFbR1WPmVHFE2EUTefa4myAopEze
test "$desk" = AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp
test "$target" = Gu45kNgK4nLpVBrhHCbZKCBzxQe3H5FyjnLyMJfiUTf

genesis="$(solana --url "$rpc" genesis-hash)"
test "$genesis" = EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG
export SOLANA_CLUSTER=devnet SOLANA_GENESIS_HASH="$genesis"
export SOLANA_RPC_URL="$rpc"
export SOLANA_ARCHIVE_RPC_URL="${SOLANA_ARCHIVE_RPC_URL:-$rpc}"
# Browser ConnectionProvider must stay public/credential-free.
export NEXT_PUBLIC_SOLANA_CLUSTER=devnet
export NEXT_PUBLIC_SOLANA_RPC_URL="${NEXT_PUBLIC_SOLANA_RPC_URL:-https://api.devnet.solana.com}"

echo "Artifacts: $run_dir"
echo "rpc_host=$(node -e 'process.stdout.write(new URL(process.env.SOLANA_RPC_URL).host)')"
solana --url "$rpc" --commitment finalized balance "$payer_pub" | tee "$run_dir/balance.txt"
solana --url "$rpc" --commitment finalized program show "$desk" | tee "$run_dir/desk.txt"
solana --url "$rpc" --commitment finalized program show "$target" | tee "$run_dir/target.txt"
programdata="$(awk '/ProgramData Address/ {print $3}' "$run_dir/target.txt")"
test -n "$programdata"

if (echo >"/dev/tcp/127.0.0.1/$app_port") 2>/dev/null; then
  echo "Local port $app_port is already in use"
  exit 1
fi

cleanup() {
  if [[ -n "${APP_PID:-}" ]]; then kill "$APP_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT

if [[ ! -d "$ROOT/apps/web/.next" ]]; then
  NEXT_PUBLIC_SOLANA_CLUSTER=devnet \
    NEXT_PUBLIC_SOLANA_RPC_URL="$NEXT_PUBLIC_SOLANA_RPC_URL" \
    pnpm build
fi

(
  cd "$ROOT/apps/web"
  exec env \
    SOLANA_RPC_URL="$rpc" \
    SOLANA_ARCHIVE_RPC_URL="$SOLANA_ARCHIVE_RPC_URL" \
    SOLANA_CLUSTER=devnet \
    SOLANA_GENESIS_HASH="$genesis" \
    DATABASE_URL="$DATABASE_URL" \
    NEXT_PUBLIC_SOLANA_CLUSTER=devnet \
    NEXT_PUBLIC_SOLANA_RPC_URL="$NEXT_PUBLIC_SOLANA_RPC_URL" \
    node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port "$app_port"
) >"$run_dir/web.log" 2>&1 &
APP_PID=$!

for _ in $(seq 1 90); do
  if curl -fsS "http://127.0.0.1:$app_port/api/health" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$APP_PID" 2>/dev/null; then cat "$run_dir/web.log"; exit 1; fi
  sleep 0.5
done

export RD_UPGRADE_SO="$so"
export RD_LOCAL_ARTIFACTS="$run_dir"
export RD_MARKET_ID="${RD_MARKET_ID:-$(date +%s)}"
export RD_OPENING_DELAY_SLOTS="${RD_OPENING_DELAY_SLOTS:-40}"
export RD_WINDOW_SLOTS="${RD_WINDOW_SLOTS:-120}"
export RD_WAIT_DEADLINE_MS="${RD_WAIT_DEADLINE_MS:-300000}"
export RD_UPGRADE_TIMEOUT_MS="${RD_UPGRADE_TIMEOUT_MS:-180000}"
export RD_LIVE_RECHECK_TIMEOUT_MS="${RD_LIVE_RECHECK_TIMEOUT_MS:-120000}"
export RD_RPC_RETRIES="${RD_RPC_RETRIES:-6}"
export RD_HTTP_TIMEOUT_MS="${RD_HTTP_TIMEOUT_MS:-120000}"
export RD_PLAYWRIGHT_PORT="$app_port"

node "$ROOT/scripts/local-market-smoke.mjs" \
  --rpc "$rpc" \
  --operator "$payer" \
  --target "$target" \
  --programdata "$programdata" \
  --app "http://127.0.0.1:$app_port" | tee "$run_dir/smoke.log"

echo "devnet-market-smoke PASS"
echo "Artifacts: $run_dir"
