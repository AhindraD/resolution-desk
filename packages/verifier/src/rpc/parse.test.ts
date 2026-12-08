import { describe, expect, it } from "vitest";

import { bytesToBase64 } from "../loader/upgrade_ix.js";
import {
  parseGetAccountInfoResult,
  parseGetSignaturesForAddressResult,
  parseGetSlotResult,
  parseGetTransactionResult,
  unwrapJsonRpcResult,
} from "./parse.js";
import { RpcReaderError } from "./types.js";

describe("unwrapJsonRpcResult", () => {
  it("returns result payloads", () => {
    expect(
      unwrapJsonRpcResult({ jsonrpc: "2.0", id: 1, result: { ok: true } }),
    ).toEqual({ ok: true });
  });

  it("maps rate limits to retryable errors without leaking transport details", () => {
    expect(() =>
      unwrapJsonRpcResult({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32005, message: "Too many requests for this RPC" },
      }),
    ).toThrow(RpcReaderError);

    try {
      unwrapJsonRpcResult({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32005, message: "Too many requests for this RPC" },
      });
    } catch (error) {
      expect(error).toBeInstanceOf(RpcReaderError);
      if (error instanceof RpcReaderError) {
        expect(error.kind).toBe("rate_limit");
        expect(error.retryable).toBe(true);
        expect(error.message).not.toMatch(/api[-_]?key|secret|token/i);
      }
    }
  });
});

describe("parseGetAccountInfoResult", () => {
  it("decodes base64 account bytes and context slot", () => {
    const data = bytesToBase64(new Uint8Array([1, 2, 3]));
    const parsed = parseGetAccountInfoResult({
      context: { slot: 210 },
      value: {
        lamports: 1000,
        owner: "BPFLoaderUpgradeab1e11111111111111111111111",
        executable: true,
        data: [data, "base64"],
      },
    });
    expect(parsed.contextSlot).toBe(210n);
    expect(parsed.value?.data).toEqual(new Uint8Array([1, 2, 3]));
  });

  it("rejects unsafe slot numbers", () => {
    expect(() =>
      parseGetAccountInfoResult({
        context: { slot: Number.MAX_SAFE_INTEGER + 1 },
        value: null,
      }),
    ).toThrow(/unsafe slot/);
  });
});

describe("parseGetSignaturesForAddressResult", () => {
  it("preserves err markers for failed transactions", () => {
    const parsed = parseGetSignaturesForAddressResult([
      {
        signature: "sig-ok",
        slot: "150",
        err: null,
        blockTime: 1,
      },
      {
        signature: "sig-fail",
        slot: 151,
        err: { InstructionError: [0, "Custom"] },
      },
    ]);
    expect(parsed[0]?.err).toBeNull();
    expect(parsed[1]?.err).not.toBeNull();
    expect(parsed[0]?.slot).toBe(150n);
  });
});

describe("parseGetTransactionResult", () => {
  it("merges loaded addresses for versioned transactions", () => {
    const parsed = parseGetTransactionResult({
      slot: 150,
      version: 0,
      meta: {
        err: null,
        fee: 5000,
        loadedAddresses: {
          writable: ["LoadedWritable111111111111111111111111111"],
          readonly: ["LoadedReadonly11111111111111111111111111"],
        },
        innerInstructions: [
          {
            index: 0,
            instructions: [
              {
                programIdIndex: 3,
                accounts: [0, 1],
                data: "AwAAAA==",
              },
            ],
          },
        ],
      },
      transaction: {
        message: {
          accountKeys: [
            "Static0xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
            "Static1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
            { pubkey: "Static2xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" },
          ],
          instructions: [
            {
              programIdIndex: 2,
              accounts: [0, 1],
              data: "AwAAAA==",
            },
          ],
        },
      },
    });

    expect(parsed?.meta?.accountKeys).toEqual([
      "Static0xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "Static1xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "Static2xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
      "LoadedWritable111111111111111111111111111",
      "LoadedReadonly11111111111111111111111111",
    ]);
    expect(parsed?.meta?.innerInstructions?.[0]?.instructions).toHaveLength(1);
  });

  it("returns null for missing bodies", () => {
    expect(parseGetTransactionResult(null)).toBeNull();
  });
});

describe("parseGetSlotResult", () => {
  it("accepts safe integers and canonical strings", () => {
    expect(parseGetSlotResult(42)).toBe(42n);
    expect(parseGetSlotResult("42")).toBe(42n);
  });
});
