import { describe, expect, it } from "vitest";

import { readRpcConfig } from "./rpc-config";

describe("readRpcConfig", () => {
  it("returns a readable error when RPC env is missing", () => {
    const result = readRpcConfig({});

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("RPC_NOT_CONFIGURED");
      expect(result.error).toContain("SOLANA_RPC_URL");
      expect(result.error).not.toMatch(/api[-_]?key|secret|token/i);
    }
  });

  it("accepts a fully specified local configuration", () => {
    const result = readRpcConfig({
      SOLANA_RPC_URL: "http://127.0.0.1:8899",
      SOLANA_CLUSTER: "local",
      SOLANA_GENESIS_HASH: "Genesis1111111111111111111111111111111111",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.cluster).toBe("local");
      expect(result.rpcUrl).toContain("127.0.0.1");
    }
  });
});
