# Resolution Desk

**Independently checkable Solana prediction-market outcomes.**

Resolution Desk lets anyone verify whether a market’s settlement matches the evidence on Solana — without trusting the operator’s write-up, and without connecting a wallet.

## The problem

Prediction markets on Solana settle on rules that are often informal, late, or hard to re-check. The “official” rule may appear after trading has already started. Evidence lives in screenshots, Discord threads, or opaque admin tools. A visitor cannot recompute the outcome from finalized chain data. When the resolver’s settlement disagrees with reality, that disagreement is easy to hide and hard to prove.

Judges, traders, and auditors are left with a trust gap: settlement authority is visible, but the evidence path is not.

## What we built

Resolution Desk turns settlement into a **receipt you can open and re-run**.

1. **Commit the rule first.** Before the market window opens, the operator anchors an immutable rule on-chain — market type, target program, slot window, and cluster identity — so the terms cannot be rewritten after the fact.
2. **Derive a verdict from finalized Solana evidence.** After close, the verifier reads Loader-v3 program state and history and decides `YES`, `NO`, `PENDING`, `INVALID_RULE`, or `INCONCLUSIVE`. When historical coverage is incomplete, uncertainty is preserved instead of silently converted into a negative.
3. **Publish a tamper-evident receipt.** The receipt carries the full rule, rule hash, evidence checks, and a domain-separated SHA-256 digest over RFC 8785 canonical JSON. Anyone can recompute the same checks.
4. **Compare settlement honestly.** The authorized resolver still signs the outcome. The receipt shows `MATCH` or `MISMATCH` against the evidence verdict. Disagreement is a first-class, reproducible result — not something to paper over.

Visitors verify without a wallet. Operators keep signing authority. The gap between “what happened on chain” and “what the market settled” becomes public and checkable.

## First market type

Baseline focus: **`program_upgrade_in_window`** — did a specific already-deployed Loader-v3 program receive a successful upgrade after opening slot `S` and at or before cutoff `C`?

That question is objective, measurable from finalized Solana state and transactions, and strong enough to prove the full integrity loop end to end on a controlled local or authorized-devnet program.

## Why it matters

| Today | With Resolution Desk |
| --- | --- |
| Rules arrive late or off-chain | Rule hash anchored **before** the opening slot |
| Evidence is narrative | Verdict from **finalized** accounts and transactions |
| Settlement is take-it-or-leave-it | Settlement compared to evidence (`MATCH` / `MISMATCH`) |
| Re-checking needs insider tools | Wallet-free receipt anyone can recompute |
| Incomplete history silently becomes “no” | Missing coverage stays **`INCONCLUSIVE`** |

Resolution Desk does not replace the resolver. It makes the evidence path as visible as the signature, so markets can be trusted — or challenged — with reproducible proof.

## Demo honesty

The product is designed so demos stay truthful:

- **Genuine** — live create → upgrade → settle → verify on a controlled program
- **Staged mismatch** — evidence says `YES`, resolver settles `NO`; the UI shows `MISMATCH`
- **Incomplete history** — missing archive range yields `INCONCLUSIVE`, not a fake `NO`

Test markets record settlement only. No user funds, payouts, or dispute windows in the baseline. Mainnet is treated as read-only replay unless a real pre-window rule already exists. Real-money trading and public production deployment stay outside v1.

## What a reviewer should see

- A rule anchored before the market window
- A public receipt opened without a wallet
- Evidence checks recomputed from finalized Solana data
- Settlement that can agree or disagree with evidence in clear states
- Incomplete history that does not pretend to be negative proof

## Closing

Resolution Desk makes Solana market resolution **checkable by default**. We prioritize a credible, reproducible integrity loop over speculative product surface area — so traders, auditors, and judges can open a receipt, re-run the checks, and see whether settlement matched the chain.
