import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  encodeProgramAccount,
  encodeProgramDataAccount,
} from "../loader/v3.js";
import {
  UPGRADEABLE_LOADER_IX,
  bytesToBase64,
  encodeLoaderInstructionTag,
} from "../loader/upgrade_ix.js";
import type {
  RpcAccountInfo,
  RpcSignatureInfo,
  RpcTransaction,
  SolanaRpcReader,
} from "../rpc/types.js";
import { RpcReaderError } from "../rpc/types.js";
import { parseRuleV1 } from "../schemas/rule.js";
import { collectAndEvaluateProgramUpgrade } from "./collect.js";

const golden = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../../fixtures/golden-v1.json"),
    "utf8",
  ),
) as { rule: unknown };

const rule = parseRuleV1(golden.rule);

function account(
  data: Uint8Array,
  slot = 210n,
  executable = true,
): RpcAccountInfo {
  return {
    contextSlot: slot,
    value: {
      data,
      owner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
      executable,
      lamports: 1n,
    },
  };
}

function upgradeTransaction(slot: bigint): RpcTransaction {
  const keys = [
    rule.target.programdata,
    rule.target.program,
    rule.market.operator,
    BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  ];
  const ix = {
    programIdIndex: 3,
    accounts: [0, 1, 2],
    data: bytesToBase64(
      encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.Upgrade),
    ),
  };
  return {
    slot,
    blockTime: null,
    version: "legacy",
    meta: {
      err: null,
      fee: 5000n,
      accountKeys: keys,
      logMessages: null,
      innerInstructions: null,
    },
    message: {
      accountKeys: keys,
      instructions: [ix],
    },
  };
}

function makeRpc(overrides?: {
  signatures?: RpcSignatureInfo[];
  transactions?: Record<string, RpcTransaction | null>;
  deploySlot?: bigint;
  failSignatures?: boolean;
  accountContextSlot?: bigint;
}): SolanaRpcReader {
  const deploySlot = overrides?.deploySlot ?? 90n;
  const signatures =
    overrides?.signatures ??
    ([
      {
        signature: "upgrade-in-window",
        slot: 150n,
        err: null,
        blockTime: null,
      },
    ] satisfies RpcSignatureInfo[]);

  return {
    async getGenesisHash() {
      return rule.network.genesis_hash;
    },
    async getSlot() {
      return 210n;
    },
    async getAccountInfo(address) {
      if (address === rule.target.program) {
        return account(encodeProgramAccount(rule.target.programdata));
      }
      if (address === rule.target.programdata) {
        return account(
          encodeProgramDataAccount({
            slot: deploySlot,
            upgradeAuthorityAddress: rule.market.operator,
          }),
          overrides?.accountContextSlot ?? 210n,
          false,
        );
      }
      return { contextSlot: 210n, value: null };
    },
    async getSignaturesForAddress() {
      if (overrides?.failSignatures) {
        throw new RpcReaderError("rate_limit", "Too many requests", true);
      }
      return signatures;
    },
    async getTransaction(signature) {
      if (overrides?.transactions && signature in overrides.transactions) {
        return overrides.transactions[signature]!;
      }
      if (signature === "upgrade-in-window") {
        return upgradeTransaction(150n);
      }
      return null;
    },
  };
}

describe("collectAndEvaluateProgramUpgrade", () => {
  it("returns YES when archive history contains an in-window upgrade", async () => {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: makeRpc(),
      rule,
      expectedGenesisHash: rule.network.genesis_hash,
      anchorPreWindow: true,
      anchorCreationSlot: 95n,
    });
    expect(result.verdict).toBe("YES");
    expect(result.qualifyingUpgrades).toHaveLength(1);
  });

  it("returns NO from unchanged state without claiming paging coverage", async () => {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: makeRpc({
        deploySlot: 90n,
        signatures: [],
      }),
      rule,
      expectedGenesisHash: rule.network.genesis_hash,
      anchorPreWindow: true,
      anchorCreationSlot: 95n,
    });
    expect(result.verdict).toBe("NO");
    expect(
      result.checks.some(
        (check) => check.reason === "STATE_UNCHANGED_THROUGH_CUTOFF",
      ),
    ).toBe(true);
  });

  it("does not infer NO from a stale ProgramData snapshot", async () => {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: makeRpc({ signatures: [], accountContextSlot: 200n }),
      rule, expectedGenesisHash: rule.network.genesis_hash,
      anchorPreWindow: true, anchorCreationSlot: 95n,
    });
    expect(result.verdict).toBe("INCONCLUSIVE");
  });

  it("returns INCONCLUSIVE on retryable archive rate limits", async () => {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: makeRpc({
        deploySlot: 250n,
        failSignatures: true,
      }),
      rule,
      expectedGenesisHash: rule.network.genesis_hash,
      anchorPreWindow: true,
      anchorCreationSlot: 95n,
    });
    expect(result.verdict).toBe("INCONCLUSIVE");
  });

  it("returns INCONCLUSIVE for later deploy when paging cannot prove coverage", async () => {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: makeRpc({
        deploySlot: 250n,
        signatures: [],
      }),
      rule,
      expectedGenesisHash: rule.network.genesis_hash,
      anchorPreWindow: true,
      anchorCreationSlot: 95n,
    });
    expect(result.verdict).toBe("INCONCLUSIVE");
    expect(result.coverage_gaps.length).toBeGreaterThan(0);
  });
});
