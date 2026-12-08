# Letter of Intent — Resolution Desk

**Project:** Resolution Desk  
**Track focus:** Solana prediction-market integrity / independent outcome verification  
**Date:** 8 December 2026  

## Intent

We intend to build and demonstrate **Resolution Desk**, a system that makes Solana prediction-market outcomes **independently checkable**.

Our goal is not to replace the authorized resolver. It is to make the gap between **evidence** and **settlement** visible, reproducible, and wallet-free for any visitor.

## Problem we address

Prediction markets often settle under conditions that outsiders cannot re-verify:

- Rules are published late, informally, or off-chain.
- Evidence is scattered across screenshots, chats, and admin tools.
- Settlement authority is clear, but the evidence path is not.
- Disagreement between “what happened” and “what was settled” is hard to prove after the fact.

That creates a trust gap for traders, judges, auditors, and the wider Solana community.

## What we will deliver

A focused baseline for one market type — **`program_upgrade_in_window`** — covering the full integrity loop:

1. **Pre-window rule commitment** — immutable rule hash anchored on-chain before opening slot `S`.
2. **Evidence verdict** — derived from finalized Solana Loader-v3 state and history, with honest `INCONCLUSIVE` when coverage is incomplete.
3. **Tamper-evident receipt** — versioned receipt core with RFC 8785 canonical JSON and SHA-256 digests.
4. **Settlement comparison** — resolver-signed outcome compared to evidence (`MATCH` / `MISMATCH` / `PENDING`).
5. **Public verification** — visitors recompute checks without connecting a wallet.

The test market records settlement only. It does **not** hold user funds, run payouts, or operate a dispute window in v1.

## Principles we commit to

- **Commit before trade.** A rule hash that appears after the window is not a valid integrity story.
- **Finalized evidence only.** Verdicts do not depend on mempool gossip or operator narrative.
- **Uncertainty stays uncertainty.** Missing archive coverage is `INCONCLUSIVE`, never a silent `NO`.
- **Mismatch is a feature.** Resolver authority remains; disagreement is shown, not hidden.
- **No leaked secrets.** RPC keys and signing material stay out of the browser and public fixtures.
- **Demo honesty.** Genuine execution, staged contradictions, and injected failures are labeled distinctly.

## Out of scope for this baseline

- Real-money trading, collateral, or automated payouts
- Multi-market-type expansion beyond Loader-v3 program upgrades
- Public mainnet deployment or mainnet writes
- Claiming venue refunds/cancellations as executed unless the venue does them and we can verify that action

## Success criteria for evaluation

A reviewer should be able to see that:

- A rule can be anchored before the market window.
- A receipt can be opened without a wallet.
- Evidence checks can be recomputed from finalized Solana data.
- Settlement can agree or disagree with evidence in a clear UI/state model.
- Incomplete history does not pretend to be a negative proof.

## Closing

Resolution Desk is our commitment to making Solana market resolution **checkable by default**. We will prioritize a credible, reproducible demo of the integrity loop over speculative product surface area.

Respectfully,  
**Resolution Desk team**
