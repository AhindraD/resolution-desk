import { decodeBase58, encodeBase58 } from "../encoding/base58.js";

/** BPF Upgradeable Loader (Loader-v3) program id. */
export const BPF_LOADER_UPGRADEABLE_PROGRAM_ID =
  "BPFLoaderUpgradeab1e11111111111111111111111" as const;

export const UPGRADEABLE_STATE = {
  Uninitialized: 0,
  Buffer: 1,
  Program: 2,
  ProgramData: 3,
} as const;

export type LoaderV3ParseErrorCode =
  | "TOO_SHORT"
  | "BAD_DISCRIMINATOR"
  | "BAD_OPTION_TAG"
  | "WRONG_OWNER"
  | "LINK_MISMATCH";

export class LoaderV3ParseError extends Error {
  readonly code: LoaderV3ParseErrorCode;

  constructor(code: LoaderV3ParseErrorCode, message: string) {
    super(message);
    this.name = "LoaderV3ParseError";
    this.code = code;
  }
}

export type ParsedProgramAccount = {
  kind: "program";
  programdataAddress: string;
};

export type ParsedProgramDataAccount = {
  kind: "programdata";
  slot: bigint;
  upgradeAuthorityAddress: string | null;
  headerLength: number;
};

function readU32LE(data: Uint8Array, offset: number): number {
  return (
    data[offset]! |
    (data[offset + 1]! << 8) |
    (data[offset + 2]! << 16) |
    (data[offset + 3]! << 24)
  ) >>> 0;
}

function readU64LE(data: Uint8Array, offset: number): bigint {
  const view = new DataView(data.buffer, data.byteOffset + offset, 8);
  return view.getBigUint64(0, true);
}

function readPubkey(data: Uint8Array, offset: number): string {
  return encodeBase58(data.subarray(offset, offset + 32));
}

export function isLoaderV3Owner(owner: string): boolean {
  return owner === BPF_LOADER_UPGRADEABLE_PROGRAM_ID;
}

/**
 * Decode an UpgradeableLoaderState::Program account (36 bytes).
 * Layout: u32 LE tag (=2) + 32-byte programdata address.
 */
export function parseProgramAccount(data: Uint8Array): ParsedProgramAccount {
  if (data.length < 36) {
    throw new LoaderV3ParseError(
      "TOO_SHORT",
      `Program account needs 36 bytes, got ${data.length}`,
    );
  }
  const tag = readU32LE(data, 0);
  if (tag !== UPGRADEABLE_STATE.Program) {
    throw new LoaderV3ParseError(
      "BAD_DISCRIMINATOR",
      `expected Program tag 2, got ${tag}`,
    );
  }
  return {
    kind: "program",
    programdataAddress: readPubkey(data, 4),
  };
}

/**
 * Decode UpgradeableLoaderState::ProgramData header.
 * Layout: u32 LE tag (=3) + u64 LE slot + Option<Pubkey>.
 */
export function parseProgramDataAccount(
  data: Uint8Array,
): ParsedProgramDataAccount {
  if (data.length < 13) {
    throw new LoaderV3ParseError(
      "TOO_SHORT",
      `ProgramData account needs at least 13 bytes, got ${data.length}`,
    );
  }
  const tag = readU32LE(data, 0);
  if (tag !== UPGRADEABLE_STATE.ProgramData) {
    throw new LoaderV3ParseError(
      "BAD_DISCRIMINATOR",
      `expected ProgramData tag 3, got ${tag}`,
    );
  }

  const slot = readU64LE(data, 4);
  const optionTag = data[12]!;
  if (optionTag === 0) {
    return {
      kind: "programdata",
      slot,
      upgradeAuthorityAddress: null,
      headerLength: 13,
    };
  }
  if (optionTag !== 1) {
    throw new LoaderV3ParseError(
      "BAD_OPTION_TAG",
      `Option tag must be 0 or 1, got ${optionTag}`,
    );
  }
  if (data.length < 45) {
    throw new LoaderV3ParseError(
      "TOO_SHORT",
      `ProgramData with authority needs 45 header bytes, got ${data.length}`,
    );
  }
  return {
    kind: "programdata",
    slot,
    upgradeAuthorityAddress: readPubkey(data, 13),
    headerLength: 45,
  };
}

export type LinkedLoaderV3Target = {
  program: ParsedProgramAccount;
  programdata: ParsedProgramDataAccount;
};

/**
 * Validate Program → ProgramData linkage for a continuously tracked Loader-v3 target.
 */
export function linkProgramToProgramData(input: {
  programOwner: string;
  programDataOwner: string;
  programData: Uint8Array;
  programdataData: Uint8Array;
  expectedProgramdataAddress: string;
}): LinkedLoaderV3Target {
  if (!isLoaderV3Owner(input.programOwner)) {
    throw new LoaderV3ParseError(
      "WRONG_OWNER",
      "program account owner is not BPF Loader Upgradeable",
    );
  }
  if (!isLoaderV3Owner(input.programDataOwner)) {
    throw new LoaderV3ParseError(
      "WRONG_OWNER",
      "programdata account owner is not BPF Loader Upgradeable",
    );
  }

  const program = parseProgramAccount(input.programData);
  if (program.programdataAddress !== input.expectedProgramdataAddress) {
    throw new LoaderV3ParseError(
      "LINK_MISMATCH",
      `program links to ${program.programdataAddress}, expected ${input.expectedProgramdataAddress}`,
    );
  }

  // Confirm expected address is a real 32-byte pubkey string.
  decodeBase58(input.expectedProgramdataAddress);

  const programdata = parseProgramDataAccount(input.programdataData);
  return { program, programdata };
}

/** Encode helpers for fixtures/tests. */
export function encodeProgramAccount(programdataAddress: string): Uint8Array {
  const out = new Uint8Array(36);
  out[0] = UPGRADEABLE_STATE.Program;
  out.set(decodeBase58(programdataAddress), 4);
  return out;
}

export function encodeProgramDataAccount(input: {
  slot: bigint;
  upgradeAuthorityAddress: string | null;
}): Uint8Array {
  if (input.upgradeAuthorityAddress === null) {
    const out = new Uint8Array(13);
    out[0] = UPGRADEABLE_STATE.ProgramData;
    const view = new DataView(out.buffer);
    view.setBigUint64(4, input.slot, true);
    out[12] = 0;
    return out;
  }
  const out = new Uint8Array(45);
  out[0] = UPGRADEABLE_STATE.ProgramData;
  const view = new DataView(out.buffer);
  view.setBigUint64(4, input.slot, true);
  out[12] = 1;
  out.set(decodeBase58(input.upgradeAuthorityAddress), 13);
  return out;
}
