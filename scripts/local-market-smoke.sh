#!/usr/bin/env bash
# Local validator create_market → settle smoke using checked-in desk codecs.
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

RPC="${SOLANA_RPC_URL:-http://127.0.0.1:8899}"
LEDGER="${ROOT}/.test-ledger-smoke"
OPERATOR_KP="${HOME}/.config/solana/id.json"
PROGRAM_SO="${ROOT}/target/deploy/resolution_desk.so"
PROGRAM_KP="${ROOT}/target/deploy/resolution_desk-keypair.json"
TARGET_KP="${ROOT}/target/deploy/smoke-target-keypair.json"

if [[ ! -f "$PROGRAM_SO" ]]; then
  echo "missing $PROGRAM_SO — run: anchor build (or cargo-build-sbf)"
  exit 1
fi

if [[ ! -f "$OPERATOR_KP" ]]; then
  mkdir -p "$(dirname "$OPERATOR_KP")"
  solana-keygen new --no-bip39-passphrase --silent --outfile "$OPERATOR_KP"
fi

if [[ ! -f "$TARGET_KP" ]]; then
  solana-keygen new --no-bip39-passphrase --silent --outfile "$TARGET_KP"
fi

PROGRAM_ID="$(solana-keygen pubkey "$PROGRAM_KP")"
TARGET_PROGRAM="$(solana-keygen pubkey "$TARGET_KP")"

cleanup() {
  if [[ -n "${VALIDATOR_PID:-}" ]] && kill -0 "$VALIDATOR_PID" 2>/dev/null; then
    kill "$VALIDATOR_PID" 2>/dev/null || true
    wait "$VALIDATOR_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

fuser -k 8899/tcp 2>/dev/null || true
rm -rf "$LEDGER"

solana-test-validator \
  --ledger "$LEDGER" \
  --reset \
  --quiet \
  --bind-address 127.0.0.1 \
  --rpc-port 8899 \
  --bpf-program "$PROGRAM_ID" "$PROGRAM_SO" \
  --bpf-program "$TARGET_PROGRAM" "$PROGRAM_SO" \
  >/tmp/rd-validator.log 2>&1 &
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
echo "genesis=$GENESIS"
echo "desk=$PROGRAM_ID"
echo "target=$TARGET_PROGRAM"
echo "programdata=$PROGRAMDATA"

node "$ROOT/scripts/local-market-smoke.mjs" \
  --rpc "$RPC" \
  --operator "$OPERATOR_KP" \
  --target "$TARGET_PROGRAM" \
  --programdata "$PROGRAMDATA" \
  --genesis "$GENESIS"

echo "local-market-smoke PASS"
