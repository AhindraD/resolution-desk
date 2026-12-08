import { describe, expect, it } from "vitest";

import { encodeBase58 } from "../encoding/base58.js";
import {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
} from "../loader/v3.js";
import {
  UPGRADEABLE_LOADER_IX,
  bytesToBase64,
  encodeLoaderInstructionTag,
} from "../loader/upgrade_ix.js";
import type { RpcTransaction } from "../rpc/types.js";
import { scanTransactionForUpgrades } from "./scan_transaction.js";

function key(byte0: number): string {
  const bytes = new Uint8Array(32);
  bytes[0] = byte0;
  bytes[31] = 50 + byte0;
  return encodeBase58(bytes);
}

function upgradeTx(input: {
  slot: bigint;
  program: string;
  programdata: string;
  err?: unknown | null;
  inner?: boolean;
}): RpcTransaction {
  const loader = BPF_LOADER_UPGRADEABLE_PROGRAM_ID;
  const keys = [input.programdata, input.program, key(3), loader];
  const data = bytesToBase64(
    encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.Upgrade),
  );
  const ix = {
    programIdIndex: 3,
    accounts: [0, 1, 2],
    data,
  };

  return {
    slot: input.slot,
    blockTime: null,
    version: "legacy",
    meta: {
      err: input.err === undefined ? null : input.err,
      fee: 5000n,
      accountKeys: keys,
      logMessages: null,
      innerInstructions: input.inner
        ? [{ index: 0, instructions: [ix] }]
        : null,
    },
    message: {
      accountKeys: keys,
      instructions: input.inner
        ? [
            {
              programIdIndex: 2,
              accounts: [],
              data: bytesToBase64(new Uint8Array([0, 0, 0, 0])),
            },
          ]
        : [ix],
    },
  };
}

describe("scanTransactionForUpgrades", () => {
  const program = key(21);
  const programdata = key(22);

  it("finds a top-level successful Upgrade", () => {
    const found = scanTransactionForUpgrades({
      signature: "sig-top",
      transaction: upgradeTx({ slot: 150n, program, programdata }),
      targetProgram: program,
      targetProgramdata: programdata,
    });
    expect(found).toHaveLength(1);
    expect(found[0]?.successful).toBe(true);
    expect(found[0]?.inner).toBe(false);
  });

  it("finds an inner Upgrade and ignores failed transactions", () => {
    const inner = scanTransactionForUpgrades({
      signature: "sig-inner",
      transaction: upgradeTx({
        slot: 160n,
        program,
        programdata,
        inner: true,
      }),
      targetProgram: program,
      targetProgramdata: programdata,
    });
    expect(inner).toHaveLength(1);
    expect(inner[0]?.inner).toBe(true);

    const failed = scanTransactionForUpgrades({
      signature: "sig-fail",
      transaction: upgradeTx({
        slot: 160n,
        program,
        programdata,
        err: { InstructionError: [0, "Custom"] },
      }),
      targetProgram: program,
      targetProgramdata: programdata,
    });
    expect(failed).toHaveLength(0);
  });

  it("ignores upgrades for unrelated targets", () => {
    const found = scanTransactionForUpgrades({
      signature: "sig-other",
      transaction: upgradeTx({ slot: 150n, program, programdata }),
      targetProgram: key(99),
      targetProgramdata: programdata,
    });
    expect(found).toHaveLength(0);
  });
});
