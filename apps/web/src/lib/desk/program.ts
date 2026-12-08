import {
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  type TransactionInstruction as TxIx,
} from "@solana/web3.js";

/** Deployed / declared program id from `programs/resolution_desk`. */
export const RESOLUTION_DESK_PROGRAM_ID = new PublicKey(
  "AAjg3DUSPvso2uZ9LHtau28U5PjgJuhDjdHfdrxWg8fp",
);

export const MARKET_SEED = new TextEncoder().encode("market");

/** Anchor `global:create_market` discriminator (from generated IDL). */
export const CREATE_MARKET_DISCRIMINATOR = Uint8Array.from([
  103, 226, 97, 235, 200, 188, 251, 254,
]);

/** Anchor `global:settle` discriminator (from generated IDL). */
export const SETTLE_DISCRIMINATOR = Uint8Array.from([
  175, 42, 185, 87, 144, 131, 102, 212,
]);

export type CreateMarketArgs = {
  marketId: bigint;
  ruleHash: Uint8Array;
  startSlot: bigint;
  endSlot: bigint;
  capturedDeploySlot: bigint;
  operator: PublicKey;
  resolver: PublicKey;
  targetProgram: PublicKey;
  targetProgramdata: PublicKey;
};

export type SettleArgs = {
  market: PublicKey;
  resolver: PublicKey;
  outcome: "YES" | "NO";
  receiptHash: Uint8Array;
};

function assertHash32(label: string, bytes: Uint8Array): void {
  if (bytes.length !== 32) {
    throw new Error(`${label} must be 32 bytes`);
  }
}

function writeU64LE(value: bigint, into: Uint8Array, offset: number): void {
  if (value < 0n || value > 0xffff_ffff_ffff_ffffn) {
    throw new Error("u64 out of range");
  }
  const view = new DataView(into.buffer, into.byteOffset, into.byteLength);
  view.setBigUint64(offset, value, true);
}

export function deriveMarketPda(
  operator: PublicKey,
  marketId: bigint,
  programId: PublicKey = RESOLUTION_DESK_PROGRAM_ID,
): [PublicKey, number] {
  const idBytes = new Uint8Array(8);
  writeU64LE(marketId, idBytes, 0);
  return PublicKey.findProgramAddressSync(
    [MARKET_SEED, operator.toBytes(), idBytes],
    programId,
  );
}

export function encodeCreateMarketData(args: {
  marketId: bigint;
  ruleHash: Uint8Array;
  startSlot: bigint;
  endSlot: bigint;
  capturedDeploySlot: bigint;
}): Uint8Array {
  assertHash32("ruleHash", args.ruleHash);
  const data = new Uint8Array(8 + 8 + 32 + 8 + 8 + 8);
  data.set(CREATE_MARKET_DISCRIMINATOR, 0);
  writeU64LE(args.marketId, data, 8);
  data.set(args.ruleHash, 16);
  writeU64LE(args.startSlot, data, 48);
  writeU64LE(args.endSlot, data, 56);
  writeU64LE(args.capturedDeploySlot, data, 64);
  return data;
}

export function encodeSettleData(args: {
  outcome: "YES" | "NO";
  receiptHash: Uint8Array;
}): Buffer {
  assertHash32("receiptHash", args.receiptHash);
  const data = new Uint8Array(8 + 1 + 32);
  data.set(SETTLE_DISCRIMINATOR, 0);
  data[8] = args.outcome === "YES" ? 0 : 1;
  data.set(args.receiptHash, 9);
  return Buffer.from(data);
}

export function buildCreateMarketInstruction(args: CreateMarketArgs): TxIx {
  const [market] = deriveMarketPda(args.operator, args.marketId);
  return new TransactionInstruction({
    programId: RESOLUTION_DESK_PROGRAM_ID,
    keys: [
      { pubkey: args.operator, isSigner: true, isWritable: true },
      { pubkey: args.resolver, isSigner: false, isWritable: false },
      { pubkey: market, isSigner: false, isWritable: true },
      { pubkey: args.targetProgram, isSigner: false, isWritable: false },
      { pubkey: args.targetProgramdata, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: Buffer.from(encodeCreateMarketData(args)),
  });
}

export function buildSettleInstruction(args: SettleArgs): TxIx {
  return new TransactionInstruction({
    programId: RESOLUTION_DESK_PROGRAM_ID,
    keys: [
      { pubkey: args.resolver, isSigner: true, isWritable: false },
      { pubkey: args.market, isSigner: false, isWritable: true },
    ],
    data: encodeSettleData(args),
  });
}

export function hexToBytes32(hex: string): Uint8Array {
  const normalized = hex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(normalized)) {
    throw new Error("expected 64-char lowercase hex digest");
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    out[i] = Number.parseInt(normalized.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
