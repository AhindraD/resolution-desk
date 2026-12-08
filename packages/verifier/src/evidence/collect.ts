import { parseU64String } from "../encoding/u64.js";
import {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  LoaderV3ParseError,
  linkProgramToProgramData,
} from "../loader/v3.js";
import { RpcReaderError, type SolanaRpcReader } from "../rpc/types.js";
import type { RuleV1 } from "../schemas/rule.js";
import {
  evaluateProgramUpgradeEvidence,
  type CoverageGap,
  type EvaluateEvidenceResult,
  type QualifyingUpgradeEvidence,
} from "./evaluate.js";
import { scanTransactionForUpgrades } from "./scan_transaction.js";

export type CollectConfig = {
  maxSignaturePages: number;
  signaturePageSize: number;
  maxTransactions: number;
};

export const DEFAULT_COLLECT_CONFIG: CollectConfig = {
  maxSignaturePages: 5,
  signaturePageSize: 100,
  maxTransactions: 50,
};

export type CollectAndEvaluateInput = {
  rpc: SolanaRpcReader;
  rule: RuleV1;
  expectedGenesisHash: string;
  anchorPreWindow: boolean;
  anchorCreationSlot?: bigint;
  config?: Partial<CollectConfig>;
};

export type CollectAndEvaluateResult = EvaluateEvidenceResult & {
  finalizedContextSlot: bigint;
  qualifyingUpgrades: QualifyingUpgradeEvidence[];
};

/**
 * Collect finalized Loader-v3 evidence through an injected RPC reader and
 * evaluate the decision table. Signature paging never alone proves a NO.
 */
export async function collectAndEvaluateProgramUpgrade(
  input: CollectAndEvaluateInput,
): Promise<CollectAndEvaluateResult> {
  const config: CollectConfig = {
    ...DEFAULT_COLLECT_CONFIG,
    ...input.config,
  };

  const genesis = await input.rpc.getGenesisHash();
  const clusterMatches = genesis === input.expectedGenesisHash && genesis === input.rule.network.genesis_hash;
  const finalizedContextSlot = await input.rpc.getSlot("finalized");
  const startSlot = parseU64String(input.rule.window.start_slot);
  const endSlot = parseU64String(input.rule.window.end_slot);

  let targetLinked = false;
  let latestDeploySlot: bigint | null = null;
  let closedOrMigrated = false;
  let continuityThroughContext = false;
  let rpcFailure: { retryable: boolean; reason: string } | undefined;

  try {
    const programInfo = await input.rpc.getAccountInfo(
      input.rule.target.program,
      "finalized",
    );
    const programdataInfo = await input.rpc.getAccountInfo(
      input.rule.target.programdata,
      "finalized",
    );

    if (!programInfo.value || !programdataInfo.value) {
      closedOrMigrated = true;
    } else if (
      !programInfo.value.executable || programdataInfo.value.executable ||
      programInfo.value.owner !== BPF_LOADER_UPGRADEABLE_PROGRAM_ID ||
      programdataInfo.value.owner !== BPF_LOADER_UPGRADEABLE_PROGRAM_ID
    ) {
      closedOrMigrated = true;
    } else {
      const linked = linkProgramToProgramData({
        programOwner: programInfo.value.owner,
        programDataOwner: programdataInfo.value.owner,
        programData: programInfo.value.data,
        programdataData: programdataInfo.value.data,
        expectedProgramdataAddress: input.rule.target.programdata,
      });
      targetLinked = true;
      latestDeploySlot = linked.programdata.slot;
      // State-backed conclusions require a finalized snapshot beyond cutoff.
      continuityThroughContext = input.anchorCreationSlot !== undefined &&
        latestDeploySlot <= input.anchorCreationSlot &&
        latestDeploySlot <= programdataInfo.contextSlot &&
        programInfo.contextSlot > endSlot && programdataInfo.contextSlot > endSlot &&
        finalizedContextSlot > endSlot;
    }
  } catch (error) {
    if (error instanceof LoaderV3ParseError) {
      targetLinked = false;
      closedOrMigrated = error.code === "WRONG_OWNER";
    } else if (error instanceof RpcReaderError) {
      rpcFailure = {
        retryable: error.retryable,
        reason: error.kind.toUpperCase(),
      };
    } else {
      throw error;
    }
  }

  const qualifyingUpgrades: QualifyingUpgradeEvidence[] = [];
  const gaps: CoverageGap[] = [];
  const completeForNo = false;

  if (clusterMatches && input.anchorPreWindow && finalizedContextSlot > endSlot) {
    try {
      let before: string | undefined;
      let pages = 0;
      let fetchedTx = 0;
      let reachedPastStart = false;

      while (pages < config.maxSignaturePages) {
        const page = await input.rpc.getSignaturesForAddress(
          input.rule.target.programdata,
          {
            limit: config.signaturePageSize,
            commitment: "finalized",
            ...(before ? { before } : {}),
          },
        );
        pages += 1;
        if (page.length === 0) {
          break;
        }

        for (const entry of page) {
          if (entry.slot < startSlot) {
            reachedPastStart = true;
          }
          if (entry.err != null) {
            continue;
          }
          if (fetchedTx >= config.maxTransactions) {
            gaps.push({
              start_slot: startSlot.toString(10),
              end_slot: entry.slot.toString(10),
              reason: "TRANSACTION_FETCH_BUDGET_EXCEEDED",
            });
            break;
          }

          const tx = await input.rpc.getTransaction(entry.signature, {
            commitment: "finalized",
            maxSupportedTransactionVersion: 0,
          });
          fetchedTx += 1;
          if (!tx || !tx.meta || tx.slot !== entry.slot ||
              (tx.signatures && tx.signatures[0] !== entry.signature) ||
              (tx.version !== "legacy" && tx.version !== 0)) {
            gaps.push({
              start_slot: entry.slot.toString(10),
              end_slot: entry.slot.toString(10),
              reason: "MISSING_TRANSACTION_BODY",
            });
            continue;
          }

          for (const match of scanTransactionForUpgrades({
            signature: entry.signature,
            transaction: tx,
            targetProgram: input.rule.target.program,
            targetProgramdata: input.rule.target.programdata,
          })) {
            qualifyingUpgrades.push({
              signature: match.signature,
              slot: match.slot,
              instructionIndex: match.instructionIndex,
              inner: match.inner,
            });
          }
        }

        if (
          gaps.some((gap) => gap.reason === "TRANSACTION_FETCH_BUDGET_EXCEEDED")
        ) {
          break;
        }

        before = page[page.length - 1]?.signature;
        if (reachedPastStart || page.length < config.signaturePageSize) {
          break;
        }
      }

      // Signature paging alone never proves complete coverage for historical NO.
      if (gaps.length === 0) {
        gaps.push({
          start_slot: input.rule.window.start_slot,
          end_slot: input.rule.window.end_slot,
          reason: "COVERAGE_NOT_PROVEN_BY_SIGNATURE_PAGING",
        });
      }
    } catch (error) {
      if (error instanceof RpcReaderError) {
        rpcFailure = {
          retryable: error.retryable,
          reason: error.kind.toUpperCase(),
        };
        gaps.push({
          start_slot: (startSlot + 1n).toString(), end_slot: endSlot.toString(),
          reason: error.kind.toUpperCase(),
        });
      } else {
        throw error;
      }
    }
  }

  const evaluated = evaluateProgramUpgradeEvidence({
    rule: input.rule,
    clusterMatches,
    ruleStructurallyValid: true,
    anchorPreWindow: input.anchorPreWindow,
    finalizedContextSlot,
    target: {
      linked: targetLinked,
      latestDeploySlot,
      continuityThroughContext,
      closedOrMigrated,
    },
    qualifyingUpgrades,
    coverage: {
      completeForNo,
      gaps,
    },
    ...(rpcFailure ? { rpcFailure } : {}),
  });

  return {
    ...evaluated,
    finalizedContextSlot,
    qualifyingUpgrades,
  };
}
