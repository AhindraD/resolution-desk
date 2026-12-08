import { describe, expect, it, vi } from "vitest";

import { createJsonRpcReader } from "./json-rpc-reader";

describe("createJsonRpcReader", () => {
  it("parses getGenesisHash and getSlot envelopes", async () => {
    const fetchImpl = vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        method: string;
        id: number;
      };
      if (body.method === "getGenesisHash") {
        return new Response(
          JSON.stringify({
            jsonrpc: "2.0",
            id: body.id,
            result: "EeCncbJfDUVyFy1CNhxYHDi2Lhj6KNd9VT2QdGiVSUET",
          }),
          { status: 200 },
        );
      }
      if (body.method === "getSlot") {
        return new Response(
          JSON.stringify({ jsonrpc: "2.0", id: body.id, result: 42 }),
          { status: 200 },
        );
      }
      return new Response("nope", { status: 500 });
    });

    const rpc = createJsonRpcReader({
      rpcUrl: "http://127.0.0.1:8899",
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    await expect(rpc.getGenesisHash()).resolves.toBe(
      "EeCncbJfDUVyFy1CNhxYHDi2Lhj6KNd9VT2QdGiVSUET",
    );
    await expect(rpc.getSlot("finalized")).resolves.toBe(42n);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });

  it("maps HTTP failures to retryable RpcReaderError", async () => {
    const rpc = createJsonRpcReader({
      rpcUrl: "http://127.0.0.1:8899",
      fetchImpl: (async () =>
        new Response("busy", { status: 503 })) as unknown as typeof fetch,
    });
    await expect(rpc.getGenesisHash()).rejects.toMatchObject({
      kind: "unavailable",
      retryable: true,
    });
  });
});
