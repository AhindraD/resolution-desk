import {
  RpcReaderError,
  parseGetAccountInfoResult,
  parseGetGenesisHashResult,
  parseGetSignaturesForAddressResult,
  parseGetSlotResult,
  parseGetTransactionResult,
  unwrapJsonRpcResult,
  type Commitment,
  type SolanaRpcReader,
} from "@resolution-desk/verifier";

export type JsonRpcReaderOptions = {
  rpcUrl: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
};

type JsonRpcRequest = {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params: unknown[];
};

/**
 * Bounded HTTPS/HTTP JSON-RPC adapter that satisfies `SolanaRpcReader`.
 * Credentials stay in the URL configured server-side; callers must not log it.
 */
export function createJsonRpcReader(
  options: JsonRpcReaderOptions,
): SolanaRpcReader {
  const timeoutMs = options.timeoutMs ?? 15_000;
  const fetchImpl = options.fetchImpl ?? fetch;
  let nextId = 1;

  async function call(method: string, params: unknown[]): Promise<unknown> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const body: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: nextId++,
      method,
      params,
    };
    try {
      const response = await fetchImpl(options.rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new RpcReaderError(
          "unavailable",
          `RPC HTTP ${response.status}`,
          response.status === 429 || response.status >= 500,
        );
      }
      const payload: unknown = await response.json();
      return unwrapJsonRpcResult(payload);
    } catch (error) {
      if (error instanceof RpcReaderError) {
        throw error;
      }
      if (error instanceof Error && error.name === "AbortError") {
        throw new RpcReaderError("timeout", "RPC request timed out", true);
      }
      throw new RpcReaderError(
        "unavailable",
        error instanceof Error ? error.message : String(error),
        true,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async getGenesisHash() {
      return parseGetGenesisHashResult(await call("getGenesisHash", []));
    },
    async getSlot(commitment: Commitment = "finalized") {
      return parseGetSlotResult(await call("getSlot", [{ commitment }]));
    },
    async getAccountInfo(
      address: string,
      commitment: Commitment = "finalized",
    ) {
      return parseGetAccountInfoResult(
        await call("getAccountInfo", [
          address,
          { encoding: "base64", commitment },
        ]),
      );
    },
    async getSignaturesForAddress(address, options = {}) {
      const commitment = options.commitment ?? "finalized";
      const config: Record<string, unknown> = {
        commitment,
        limit: options.limit ?? 100,
      };
      if (options.before) config["before"] = options.before;
      if (options.until) config["until"] = options.until;
      return parseGetSignaturesForAddressResult(
        await call("getSignaturesForAddress", [address, config]),
      );
    },
    async getTransaction(signature, options = {}) {
      const commitment = options.commitment ?? "finalized";
      const maxSupportedTransactionVersion =
        options.maxSupportedTransactionVersion ?? 0;
      return parseGetTransactionResult(
        await call("getTransaction", [
          signature,
          {
            encoding: "json",
            commitment,
            maxSupportedTransactionVersion,
          },
        ]),
      );
    },
  };
}
