#!/usr/bin/env bash
set -euo pipefail
export PATH="$HOME/.cargo/bin:$HOME/.local/share/solana/install/active_release/bin:$PATH"
cd /home/kibi/web3projects/hackathons/solana-hacks/resolution-desk

# LiteSVM 0.18 loads SBPF v0 builds reliably with the current Anchor pin.
anchor build --arch v0
cargo test --manifest-path tests/program-litesvm/Cargo.toml -- --nocapture
