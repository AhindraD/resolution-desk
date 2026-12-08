import { describe, expect, it } from "vitest";

import { decodeBase58, encodeBase58, isSolanaAddress } from "./base58.js";

describe("base58", () => {
  it("round-trips 32-byte addresses", () => {
    const bytes = new Uint8Array(32);
    bytes[0] = 7;
    bytes[31] = 9;
    const encoded = encodeBase58(bytes);
    expect(isSolanaAddress(encoded)).toBe(true);
    expect(encodeBase58(decodeBase58(encoded))).toBe(encoded);
  });

  it("accepts the all-zero system address", () => {
    expect(isSolanaAddress("11111111111111111111111111111111")).toBe(true);
    expect(decodeBase58("11111111111111111111111111111111")).toEqual(
      new Uint8Array(32),
    );
  });
});
