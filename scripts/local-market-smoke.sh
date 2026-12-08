#!/usr/bin/env bash
# Local validator, production app, and wallet-free receipt smoke.
# Loads programs at genesis via --bpf-program (avoids runtime SBPF deploy gates).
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
  exec bash "$ROOT/scripts/with-test-postgres.sh" bash "$ROOT/scripts/local-market-smoke.sh" "$@"
fi

RPC_PORT="${RD_LOCAL_RPC_PORT:-8899}"
APP_PORT="${RD_PLAYWRIGHT_PORT:-3100}"
RPC="http://127.0.0.1:$RPC_PORT"
mkdir -p "$ROOT/test-output"
RUN_DIR="$(mktemp -d "$ROOT/test-output/local-market.XXXXXX")"
LEDGER="$RUN_DIR/ledger"
OPERATOR_KP="$RUN_DIR/operator.json"
PROGRAM_SO="${ROOT}/target/deploy/resolution_desk.so"
PROGRAM_KP="${ROOT}/target/deploy/resolution_desk-keypair.json"
TARGET_KP="${ROOT}/target/deploy/smoke-target-keypair.json"

if [[ ! -f "$PROGRAM_SO" ]]; then
  echo "missing $PROGRAM_SO — run: anchor build (or cargo-build-sbf)"
  exit 1
fi

solana-keygen new --no-bip39-passphrase --silent --outfile "$OPERATOR_KP"

if [[ ! -f "$TARGET_KP" ]]; then
  solana-keygen new --no-bip39-passphrase --silent --outfile "$TARGET_KP"
fi

PROGRAM_ID="$(solana-keygen pubkey "$PROGRAM_KP")"
TARGET_PROGRAM="$(solana-keygen pubkey "$TARGET_KP")"

cleanup() {
  if [[ -n "${APP_PID:-}" ]]; then kill "$APP_PID" 2>/dev/null || true; fi
  if [[ -n "${VALIDATOR_PID:-}" ]] && kill -0 "$VALIDATOR_PID" 2>/dev/null; then
    kill "$VALIDATOR_PID" 2>/dev/null || true
    wait "$VALIDATOR_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

for port in "$RPC_PORT" "$APP_PORT"; do
  if (echo >"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
    echo "Local port $port is already in use"
    exit 1
  fi
done

solana-test-validator \
  --ledger "$LEDGER" \
  --reset \
  --quiet \
  --bind-address 127.0.0.1 \
  --rpc-port "$RPC_PORT" \
  --bpf-program "$PROGRAM_ID" "$PROGRAM_SO" \
  --upgradeable-program "$TARGET_PROGRAM" "$PROGRAM_SO" "$OPERATOR_KP" \
  >"$RUN_DIR/validator.log" 2>&1 &
VALIDATOR_PID=$!

for _ in $(seq 1 60); do
  if solana --url "$RPC" cluster-version >/dev/null 2>&1; then
    break
  fi
  sleep 0.5
done

OPERATOR_PUB="$(solana-keygen pubkey "$OPERATOR_KP")"
solana --url "$RPC" airdrop 100 "$OPERATOR_PUB"
solana --url "$RPC" balance "$OPERATOR_PUB"

PROGRAMDATA="$(solana --url "$RPC" program show "$TARGET_PROGRAM" | awk '/ProgramData Address/ {print $3}')"
if [[ -z "$PROGRAMDATA" ]]; then
  echo "failed to resolve ProgramData for $TARGET_PROGRAM"
  solana --url "$RPC" program show "$TARGET_PROGRAM" || true
  exit 1
fi

GENESIS="$(solana --url "$RPC" genesis-hash)"
if [[ "${RD_LOCAL_UPGRADE:-0}" == 1 ]]; then export RD_UPGRADE_SO="${RD_UPGRADE_SO:-$PROGRAM_SO}" RD_LOCAL_ARTIFACTS="$RUN_DIR"; fi
echo "genesis=$GENESIS"
echo "desk=$PROGRAM_ID"
echo "target=$TARGET_PROGRAM"
echo "programdata=$PROGRAMDATA"

export SOLANA_RPC_URL="$RPC" SOLANA_CLUSTER=local SOLANA_GENESIS_HASH="$GENESIS"
unset SOLANA_ARCHIVE_RPC_URL
export RD_PLAYWRIGHT_PORT="$APP_PORT" RD_LOCAL_ARTIFACTS="$RUN_DIR"
(
  cd "$ROOT/apps/web"
  exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port "$APP_PORT"
) >"$RUN_DIR/web.log" 2>&1 &
APP_PID=$!
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$APP_PORT/api/health" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$APP_PID" 2>/dev/null; then cat "$RUN_DIR/web.log"; exit 1; fi
  sleep 0.25
done

node "$ROOT/scripts/local-market-smoke.mjs" \
  --rpc "$RPC" \
  --operator "$OPERATOR_KP" \
  --target "$TARGET_PROGRAM" \
  --programdata "$PROGRAMDATA" \
  --app "http://127.0.0.1:$APP_PORT"

echo "Artifacts: $RUN_DIR"

echo "local-market-smoke PASS"
