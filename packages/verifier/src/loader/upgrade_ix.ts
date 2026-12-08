import { BPF_LOADER_UPGRADEABLE_PROGRAM_ID } from "./v3.js";

/** Matches `UpgradeableLoaderInstruction` order in the Loader-v3 interface. */
export const UPGRADEABLE_LOADER_IX = {
  InitializeBuffer: 0,
  Write: 1,
  DeployWithMaxDataLen: 2,
  Upgrade: 3,
  SetAuthority: 4,
  Close: 5,
  ExtendProgram: 6,
  SetAuthorityChecked: 7,
} as const;

export type UpgradeableLoaderIxName = keyof typeof UPGRADEABLE_LOADER_IX;

export type DecodedLoaderInstruction =
  | { name: UpgradeableLoaderIxName; tag: number }
  | { name: "unknown"; tag: number };

export type NormalizedInstruction = {
  programId: string;
  accounts: string[];
  data: Uint8Array;
  stackHeight?: number | null;
};

export type QualifyingUpgradeMatch = {
  programId: string;
  programdataAddress: string;
  programAddress: string;
  instructionIndex: number;
  inner: boolean;
};

function readU32LE(data: Uint8Array, offset: number): number {
  return (
    data[offset]! |
    (data[offset + 1]! << 8) |
    (data[offset + 2]! << 16) |
    (data[offset + 3]! << 24)
  ) >>> 0;
}

export function decodeUpgradeableLoaderInstruction(
  data: Uint8Array,
): DecodedLoaderInstruction {
  if (data.length < 4) {
    return { name: "unknown", tag: -1 };
  }
  const tag = readU32LE(data, 0);
  const entry = (
    Object.entries(UPGRADEABLE_LOADER_IX) as [UpgradeableLoaderIxName, number][]
  ).find(([, value]) => value === tag);
  if (!entry) {
    return { name: "unknown", tag };
  }
  return { name: entry[0], tag };
}

/**
 * A qualifying Upgrade touches the exact ProgramData + Program pair under the
 * upgradeable loader. Account order follows the Loader-v3 Upgrade instruction.
 */
export function matchQualifyingUpgrade(input: {
  instruction: NormalizedInstruction;
  targetProgram: string;
  targetProgramdata: string;
  instructionIndex: number;
  inner: boolean;
}): QualifyingUpgradeMatch | null {
  if (input.instruction.programId !== BPF_LOADER_UPGRADEABLE_PROGRAM_ID) {
    return null;
  }
  const decoded = decodeUpgradeableLoaderInstruction(input.instruction.data);
  if (decoded.name !== "Upgrade") {
    return null;
  }
  const programdata = input.instruction.accounts[0];
  const program = input.instruction.accounts[1];
  if (!programdata || !program) {
    return null;
  }
  if (
    programdata !== input.targetProgramdata ||
    program !== input.targetProgram
  ) {
    return null;
  }
  return {
    programId: input.instruction.programId,
    programdataAddress: programdata,
    programAddress: program,
    instructionIndex: input.instructionIndex,
    inner: input.inner,
  };
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/** Encode a Loader-v3 instruction tag for fixtures. */
export function encodeLoaderInstructionTag(tag: number): Uint8Array {
  const out = new Uint8Array(4);
  out[0] = tag & 0xff;
  out[1] = (tag >> 8) & 0xff;
  out[2] = (tag >> 16) & 0xff;
  out[3] = (tag >> 24) & 0xff;
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
