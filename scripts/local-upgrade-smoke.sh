#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.local/share/solana/install/active_release/bin:$PATH"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
if [[ -z "${RD_UPGRADE_SO:-}" ]]; then
  cargo build-sbf --manifest-path programs/resolution_desk/Cargo.toml --arch v3 --sbf-out-dir "$ROOT/test-output/sbpf-v3"
  export RD_UPGRADE_SO="$ROOT/test-output/sbpf-v3/resolution_desk.so"
fi
export RD_LOCAL_UPGRADE=1
exec bash "$ROOT/scripts/local-market-smoke.sh"
