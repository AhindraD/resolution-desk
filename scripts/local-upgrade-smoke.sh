#!/usr/bin/env bash
# DEMO-01 upgrade smoke (runtime deploy + Upgrade ix).
# Currently BLOCKED on Agave 4.1.2/4.4.2: loader rejects current platform-tools
# ELF ("sbpf_version required by the executable which are not enabled").
# Use LiteSVM `in_window_programdata_slot_then_settle` for lifecycle shape, and
# `pnpm test:local-smoke` for live RPC evidence NO against an unchanged target.
set -euo pipefail

echo "BLOCKED: runtime program deploy/upgrade requires an SBPF-compatible"
echo "validator ↔ platform-tools pairing. Tried Agave 4.4.2 + tools v1.54/v0."
echo "Tracked in docs/PROGRESS.md / DEC-016 follow-up."
exit 3
