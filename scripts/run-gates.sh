#!/usr/bin/env bash
set -euo pipefail
export NVM_DIR="$HOME/.nvm"
# shellcheck disable=SC1091
. "$NVM_DIR/nvm.sh"
nvm use 24.23.0
cd /home/kibi/web3projects/hackathons/solana-hacks/resolution-desk
pnpm test:unit
pnpm typecheck
pnpm lint
echo GATES_OK
