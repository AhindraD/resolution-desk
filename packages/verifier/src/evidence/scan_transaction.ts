import {
  base64ToBytes,
  matchQualifyingUpgrade,
  type QualifyingUpgradeMatch,
} from "../loader/upgrade_ix.js";
import type { RpcTransaction } from "../rpc/types.js";

export type ScannedUpgrade = QualifyingUpgradeMatch & {
  signature: string;
  slot: bigint;
  successful: boolean;
};

function resolveAccountKeys(tx: RpcTransaction): string[] {
  return tx.meta?.accountKeys ?? tx.message.accountKeys;
}

function normalizeInstruction(
  accountKeys: string[],
  ix: { programIdIndex: number; accounts: number[]; data: string },
) {
  const programId = accountKeys[ix.programIdIndex];
  if (!programId) {
    return null;
  }
  if (ix.accounts.some((index) => accountKeys[index] === undefined)) return null;
  const accounts = ix.accounts.map((index) => accountKeys[index]!);
  return {
    programId,
    accounts,
    data: base64ToBytes(ix.data),
  };
}

/**
 * Scan a finalized transaction for Loader-v3 Upgrade instructions that match
 * the target pair. Failed transactions never qualify.
 */
export function scanTransactionForUpgrades(input: {
  signature: string;
  transaction: RpcTransaction;
  targetProgram: string;
  targetProgramdata: string;
}): ScannedUpgrade[] {
  const { transaction } = input;
  const successful = transaction.meta?.err === null &&
    (transaction.version === "legacy" || transaction.version === 0);
  const accountKeys = resolveAccountKeys(transaction);
  const found: ScannedUpgrade[] = [];

  transaction.message.instructions.forEach((ix, instructionIndex) => {
    const normalized = normalizeInstruction(accountKeys, ix);
    if (!normalized) {
      return;
    }
    const match = matchQualifyingUpgrade({
      instruction: normalized,
      targetProgram: input.targetProgram,
      targetProgramdata: input.targetProgramdata,
      instructionIndex,
      inner: false,
    });
    if (match && successful) {
      found.push({
        ...match,
        signature: input.signature,
        slot: transaction.slot,
        successful: true,
      });
    }
  });

  for (const group of transaction.meta?.innerInstructions ?? []) {
    group.instructions.forEach((ix, innerIndex) => {
      const normalized = normalizeInstruction(accountKeys, ix);
      if (!normalized) {
        return;
      }
      const match = matchQualifyingUpgrade({
        instruction: normalized,
        targetProgram: input.targetProgram,
        targetProgramdata: input.targetProgramdata,
        instructionIndex: innerIndex,
        inner: true,
      });
      if (match && successful) {
        found.push({
          ...match,
          signature: input.signature,
          slot: transaction.slot,
          successful: true,
        });
      }
    });
  }

  return found;
}
