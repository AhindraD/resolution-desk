import { PublicKey } from "@solana/web3.js";

import { bytesToHex } from "./program";

export const MARKET_DISCRIMINATOR = Uint8Array.of(219, 190, 213, 55, 0, 227, 198, 154);

export type DecodedMarket = {
  version: number;
  bump: number;
  marketId: bigint;
  operator: string;
  resolver: string;
  ruleHash: string;
  targetProgram: string;
  targetProgramdata: string;
  capturedDeploySlot: bigint;
  startSlot: bigint;
  endSlot: bigint;
  creationSlot: bigint;
  settlement:
    | { status: "open" }
    | {
        status: "settled";
        outcome: "YES" | "NO";
        receiptHash: string;
        settlementSlot: bigint;
      };
};

function readU64LE(data: Uint8Array, offset: number): bigint {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  return view.getBigUint64(offset, true);
}

function readPubkey(data: Uint8Array, offset: number): PublicKey {
  return new PublicKey(data.subarray(offset, offset + 32));
}

/**
 * Decode an Anchor `Market` account (8-byte discriminator + InitSpace fields).
 * Settlement enum is stored with Anchor's enum discriminant (0=Open, 1=Settled).
 */
export function decodeMarketAccount(data: Uint8Array): DecodedMarket {
  // discriminator(8) + version(1) + bump(1) + market_id(8) + 4*pubkey(128) + rule(32)
  // + 4*u64(32) + settlement enum
  const minOpen = 8 + 1 + 1 + 8 + 32 * 4 + 32 + 8 * 4 + 1;
  if (data.length < minOpen) {
    throw new Error(`Market account too short: ${data.length}`);
  }

  if (!MARKET_DISCRIMINATOR.every((byte, i) => data[i] === byte) || data[8] !== 1) {
    throw new Error("Unsupported Market discriminator or version");
  }

  let o = 8;
  const version = data[o]!;
  o += 1;
  const bump = data[o]!;
  o += 1;
  const marketId = readU64LE(data, o);
  o += 8;
  const operator = readPubkey(data, o).toBase58();
  o += 32;
  const resolver = readPubkey(data, o).toBase58();
  o += 32;
  const ruleHash = bytesToHex(data.subarray(o, o + 32));
  o += 32;
  const targetProgram = readPubkey(data, o).toBase58();
  o += 32;
  const targetProgramdata = readPubkey(data, o).toBase58();
  o += 32;
  const capturedDeploySlot = readU64LE(data, o);
  o += 8;
  const startSlot = readU64LE(data, o);
  o += 8;
  const endSlot = readU64LE(data, o);
  o += 8;
  const creationSlot = readU64LE(data, o);
  o += 8;

  const settlementTag = data[o];
  o += 1;
  let settlement: DecodedMarket["settlement"];
  if (settlementTag === 0) {
    settlement = { status: "open" };
  } else if (settlementTag === 1) {
    if (data.length < o + 1 + 32 + 8) {
      throw new Error("Market settled variant truncated");
    }
    const outcomeTag = data[o]!;
    if (outcomeTag !== 0 && outcomeTag !== 1) throw new Error("Unknown settlement outcome");
    o += 1;
    const receiptHash = bytesToHex(data.subarray(o, o + 32));
    o += 32;
    const settlementSlot = readU64LE(data, o);
    settlement = {
      status: "settled",
      outcome: outcomeTag === 0 ? "YES" : "NO",
      receiptHash,
      settlementSlot,
    };
  } else {
    throw new Error(`Unknown settlement tag ${settlementTag}`);
  }

  return {
    version,
    bump,
    marketId,
    operator,
    resolver,
    ruleHash,
    targetProgram,
    targetProgramdata,
    capturedDeploySlot,
    startSlot,
    endSlot,
    creationSlot,
    settlement,
  };
}

export function marketToJson(market: DecodedMarket) {
  return {
    version: market.version,
    bump: market.bump,
    market_id: market.marketId.toString(),
    operator: market.operator,
    resolver: market.resolver,
    rule_hash: market.ruleHash,
    target_program: market.targetProgram,
    target_programdata: market.targetProgramdata,
    captured_deploy_slot: market.capturedDeploySlot.toString(),
    start_slot: market.startSlot.toString(),
    end_slot: market.endSlot.toString(),
    creation_slot: market.creationSlot.toString(),
    settlement:
      market.settlement.status === "open"
        ? { status: "open" as const }
        : {
            status: "settled" as const,
            outcome: market.settlement.outcome,
            receipt_hash: market.settlement.receiptHash,
            settlement_slot: market.settlement.settlementSlot.toString(),
          },
  };
}
