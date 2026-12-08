import { describe, expect, it } from "vitest";

import { encodeBase58 } from "../encoding/base58.js";
import {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  encodeProgramAccount,
} from "./v3.js";
import {
  UPGRADEABLE_LOADER_IX,
  base64ToBytes,
  bytesToBase64,
  decodeUpgradeableLoaderInstruction,
  encodeLoaderInstructionTag,
  matchQualifyingUpgrade,
} from "./upgrade_ix.js";

function key(byte0: number): string {
  const bytes = new Uint8Array(32);
  bytes[0] = byte0;
  bytes[31] = 100 + byte0;
  return encodeBase58(bytes);
}

describe("decodeUpgradeableLoaderInstruction", () => {
  it("recognizes Upgrade and non-qualifying tags", () => {
    expect(
      decodeUpgradeableLoaderInstruction(
        encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.Upgrade),
      ),
    ).toEqual({ name: "Upgrade", tag: 3 });
    expect(
      decodeUpgradeableLoaderInstruction(
        encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.SetAuthority),
      ),
    ).toEqual({ name: "SetAuthority", tag: 4 });
    expect(
      decodeUpgradeableLoaderInstruction(
        encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.DeployWithMaxDataLen),
      ),
    ).toEqual({ name: "DeployWithMaxDataLen", tag: 2 });
  });
});

describe("matchQualifyingUpgrade", () => {
  const program = key(11);
  const programdata = key(12);
  const otherProgram = key(13);

  const upgradeIx = {
    programId: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
    accounts: [programdata, program, key(1), key(2), key(3), key(4), key(5)],
    data: encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.Upgrade),
  };

  it("matches the exact target pair", () => {
    expect(
      matchQualifyingUpgrade({
        instruction: upgradeIx,
        targetProgram: program,
        targetProgramdata: programdata,
        instructionIndex: 0,
        inner: false,
      }),
    ).toMatchObject({
      programAddress: program,
      programdataAddress: programdata,
      inner: false,
    });
  });

  it("rejects unrelated programs, failed tags, and wrong account order targets", () => {
    expect(
      matchQualifyingUpgrade({
        instruction: upgradeIx,
        targetProgram: otherProgram,
        targetProgramdata: programdata,
        instructionIndex: 0,
        inner: false,
      }),
    ).toBeNull();

    expect(
      matchQualifyingUpgrade({
        instruction: {
          ...upgradeIx,
          data: encodeLoaderInstructionTag(UPGRADEABLE_LOADER_IX.SetAuthority),
        },
        targetProgram: program,
        targetProgramdata: programdata,
        instructionIndex: 0,
        inner: false,
      }),
    ).toBeNull();

    expect(
      matchQualifyingUpgrade({
        instruction: {
          ...upgradeIx,
          programId: program,
        },
        targetProgram: program,
        targetProgramdata: programdata,
        instructionIndex: 0,
        inner: false,
      }),
    ).toBeNull();
  });

  it("round-trips base64 instruction data used in RPC fixtures", () => {
    const encoded = bytesToBase64(upgradeIx.data);
    expect(base64ToBytes(encoded)).toEqual(upgradeIx.data);
    // Ensure Program account encoding remains independent of ix decoding.
    expect(encodeProgramAccount(programdata).length).toBe(36);
  });
});
