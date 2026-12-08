import { Keypair } from "@solana/web3.js";
import { describe, expect, it } from "vitest";

import { MARKET_DISCRIMINATOR, decodeMarketAccount, marketToJson } from "./market-account";

function writeU64(buf: Uint8Array, offset: number, value: bigint): void {
  new DataView(buf.buffer, buf.byteOffset, buf.byteLength).setBigUint64(
    offset,
    value,
    true,
  );
}

describe("decodeMarketAccount", () => {
  it("decodes an open market", () => {
    const operator = Keypair.generate().publicKey;
    const resolver = Keypair.generate().publicKey;
    const target = Keypair.generate().publicKey;
    const programdata = Keypair.generate().publicKey;
    const data = new Uint8Array(8 + 1 + 1 + 8 + 32 * 4 + 32 + 8 * 4 + 1);
    data.set(MARKET_DISCRIMINATOR);
    let o = 8;
    data[o++] = 1;
    data[o++] = 255;
    writeU64(data, o, 42n);
    o += 8;
    data.set(operator.toBytes(), o);
    o += 32;
    data.set(resolver.toBytes(), o);
    o += 32;
    data.fill(0xab, o, o + 32);
    o += 32;
    data.set(target.toBytes(), o);
    o += 32;
    data.set(programdata.toBytes(), o);
    o += 32;
    writeU64(data, o, 50n);
    o += 8;
    writeU64(data, o, 100n);
    o += 8;
    writeU64(data, o, 200n);
    o += 8;
    writeU64(data, o, 90n);
    o += 8;
    data[o] = 0;

    const market = decodeMarketAccount(data);
    expect(market.marketId).toBe(42n);
    expect(market.operator).toBe(operator.toBase58());
    expect(market.settlement).toEqual({ status: "open" });
    expect(marketToJson(market).start_slot).toBe("100");
  });

  it("decodes a settled market", () => {
    const operator = Keypair.generate().publicKey;
    const resolver = Keypair.generate().publicKey;
    const target = Keypair.generate().publicKey;
    const programdata = Keypair.generate().publicKey;
    const data = new Uint8Array(8 + 1 + 1 + 8 + 32 * 4 + 32 + 8 * 4 + 1 + 1 + 32 + 8);
    data.set(MARKET_DISCRIMINATOR);
    let o = 8;
    data[o++] = 1;
    data[o++] = 1;
    writeU64(data, o, 1n);
    o += 8;
    data.set(operator.toBytes(), o);
    o += 32;
    data.set(resolver.toBytes(), o);
    o += 32;
    data.fill(1, o, o + 32);
    o += 32;
    data.set(target.toBytes(), o);
    o += 32;
    data.set(programdata.toBytes(), o);
    o += 32;
    writeU64(data, o, 1n);
    o += 8;
    writeU64(data, o, 2n);
    o += 8;
    writeU64(data, o, 3n);
    o += 8;
    writeU64(data, o, 4n);
    o += 8;
    data[o++] = 1;
    data[o++] = 0;
    data.fill(0xcd, o, o + 32);
    o += 32;
    writeU64(data, o, 999n);

    const market = decodeMarketAccount(data);
    expect(market.settlement.status).toBe("settled");
    if (market.settlement.status === "settled") {
      expect(market.settlement.outcome).toBe("YES");
      expect(market.settlement.settlementSlot).toBe(999n);
    }
  });
});
