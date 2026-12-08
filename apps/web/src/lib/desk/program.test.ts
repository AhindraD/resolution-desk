import { createHash } from "node:crypto";

import { Keypair, PublicKey } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import {
  CREATE_MARKET_DISCRIMINATOR,
  SETTLE_DISCRIMINATOR,
  buildCreateMarketInstruction,
  buildSettleInstruction,
  deriveMarketPda,
  encodeCreateMarketData,
  encodeSettleData,
  hexToBytes32,
} from "./program";

function disc(name: string): number[] {
  return [
    ...createHash("sha256").update(`global:${name}`).digest().subarray(0, 8),
  ];
}

describe("desk program codecs", () => {
  it("matches Anchor discriminators", () => {
    expect([...CREATE_MARKET_DISCRIMINATOR]).toEqual(disc("create_market"));
    expect([...SETTLE_DISCRIMINATOR]).toEqual(disc("settle"));
  });

  it("derives market PDA from operator + little-endian market id", () => {
    const operator = new PublicKey(
      "g35TxFqwMx95vCk63fTxGTHb6ei4W24qg5t2x6xD3fu",
    );
    const [pda, bump] = deriveMarketPda(operator, 1n);
    expect(bump).toBeGreaterThanOrEqual(0);
    expect(pda.toBase58()).toMatch(/^[1-9A-HJ-NP-Za-km-z]+$/);

    const again = deriveMarketPda(operator, 1n)[0];
    expect(again.equals(pda)).toBe(true);
    expect(deriveMarketPda(operator, 2n)[0].equals(pda)).toBe(false);
  });

  it("encodes create_market and settle instruction layouts", () => {
    const ruleHash = hexToBytes32(
      "80cd06c8be883aee51b578b665d0eeef473fb6887e19aca50a02c682cdc06da0",
    );
    const createData = Buffer.from(encodeCreateMarketData({
      marketId: 1n,
      ruleHash,
      startSlot: 100n,
      endSlot: 200n,
      capturedDeploySlot: 50n,
    }));
    expect(createData.subarray(0, 8)).toEqual(
      Buffer.from(CREATE_MARKET_DISCRIMINATOR),
    );
    expect(createData.readBigUInt64LE(8)).toBe(1n);
    expect(createData.subarray(16, 48)).toEqual(Buffer.from(ruleHash));
    expect(createData.readBigUInt64LE(48)).toBe(100n);
    expect(createData.readBigUInt64LE(56)).toBe(200n);
    expect(createData.readBigUInt64LE(64)).toBe(50n);

    const receiptHash = hexToBytes32(
      "dfa8f235d1c04109db767f351101661b63ce994bc4e1eaca5fea6dba3db020dd",
    );
    const settleYes = encodeSettleData({ outcome: "YES", receiptHash });
    const settleNo = encodeSettleData({ outcome: "NO", receiptHash });
    expect(settleYes[8]).toBe(0);
    expect(settleNo[8]).toBe(1);
    expect(settleYes.subarray(9)).toEqual(Buffer.from(receiptHash));
  });

  it("builds create/settle instructions with expected accounts", () => {
    const operator = Keypair.generate().publicKey;
    const resolver = Keypair.generate().publicKey;
    const targetProgram = Keypair.generate().publicKey;
    const targetProgramdata = Keypair.generate().publicKey;
    const [market] = deriveMarketPda(operator, 7n);

    const createIx = buildCreateMarketInstruction({
      marketId: 7n,
      ruleHash: new Uint8Array(32).fill(1),
      startSlot: 10n,
      endSlot: 20n,
      capturedDeploySlot: 1n,
      operator,
      resolver,
      targetProgram,
      targetProgramdata,
    });
    expect(createIx.keys).toHaveLength(6);
    expect(createIx.keys[0]?.pubkey.equals(operator)).toBe(true);
    expect(createIx.keys[0]?.isSigner).toBe(true);
    expect(createIx.keys[2]?.pubkey.equals(market)).toBe(true);

    const settleIx = buildSettleInstruction({
      market,
      resolver,
      outcome: "NO",
      receiptHash: new Uint8Array(32).fill(9),
    });
    expect(settleIx.keys).toHaveLength(2);
    expect(settleIx.keys[0]?.pubkey.equals(resolver)).toBe(true);
    expect(settleIx.keys[0]?.isSigner).toBe(true);
  });
});
