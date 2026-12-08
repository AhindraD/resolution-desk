import { describe, expect, it } from "vitest";

import { encodeBase58 } from "../encoding/base58.js";
import {
  BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
  LoaderV3ParseError,
  encodeProgramAccount,
  encodeProgramDataAccount,
  linkProgramToProgramData,
  parseProgramAccount,
  parseProgramDataAccount,
} from "./v3.js";

function key(byte0: number): string {
  const bytes = new Uint8Array(32);
  bytes[0] = byte0;
  bytes[31] = 255 - byte0;
  return encodeBase58(bytes);
}

describe("parseProgramAccount", () => {
  it("decodes a Program → ProgramData link", () => {
    const programdata = key(42);
    const parsed = parseProgramAccount(encodeProgramAccount(programdata));
    expect(parsed.kind).toBe("program");
    expect(parsed.programdataAddress).toBe(programdata);
  });

  it("rejects wrong discriminator and short buffers", () => {
    expect(() => parseProgramAccount(new Uint8Array(35))).toThrow(
      LoaderV3ParseError,
    );
    const bad = encodeProgramAccount(key(1));
    bad[0] = 3;
    expect(() => parseProgramAccount(bad)).toThrow(/tag 2/);
  });
});

describe("parseProgramDataAccount", () => {
  it("decodes slot and absent upgrade authority", () => {
    const parsed = parseProgramDataAccount(
      encodeProgramDataAccount({ slot: 150n, upgradeAuthorityAddress: null }),
    );
    expect(parsed.slot).toBe(150n);
    expect(parsed.upgradeAuthorityAddress).toBeNull();
    expect(parsed.headerLength).toBe(13);
  });

  it("decodes slot and present upgrade authority", () => {
    const authority = key(9);
    const parsed = parseProgramDataAccount(
      encodeProgramDataAccount({
        slot: 1_000_000n,
        upgradeAuthorityAddress: authority,
      }),
    );
    expect(parsed.slot).toBe(1_000_000n);
    expect(parsed.upgradeAuthorityAddress).toBe(authority);
    expect(parsed.headerLength).toBe(45);
  });

  it("rejects corrupt option tags", () => {
    const data = encodeProgramDataAccount({
      slot: 1n,
      upgradeAuthorityAddress: null,
    });
    data[12] = 2;
    expect(() => parseProgramDataAccount(data)).toThrow(/Option tag/);
  });
});

describe("linkProgramToProgramData", () => {
  it("accepts a matching Loader-v3 pair", () => {
    const programdataAddress = key(7);
    const linked = linkProgramToProgramData({
      programOwner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
      programDataOwner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
      programData: encodeProgramAccount(programdataAddress),
      programdataData: encodeProgramDataAccount({
        slot: 99n,
        upgradeAuthorityAddress: key(3),
      }),
      expectedProgramdataAddress: programdataAddress,
    });
    expect(linked.programdata.slot).toBe(99n);
  });

  it("rejects wrong owners and mismatched links", () => {
    const programdataAddress = key(7);
    expect(() =>
      linkProgramToProgramData({
        programOwner: key(1),
        programDataOwner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
        programData: encodeProgramAccount(programdataAddress),
        programdataData: encodeProgramDataAccount({
          slot: 1n,
          upgradeAuthorityAddress: null,
        }),
        expectedProgramdataAddress: programdataAddress,
      }),
    ).toThrow(/owner/);

    expect(() =>
      linkProgramToProgramData({
        programOwner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
        programDataOwner: BPF_LOADER_UPGRADEABLE_PROGRAM_ID,
        programData: encodeProgramAccount(programdataAddress),
        programdataData: encodeProgramDataAccount({
          slot: 1n,
          upgradeAuthorityAddress: null,
        }),
        expectedProgramdataAddress: key(8),
      }),
    ).toThrow(/links to/);
  });
});
