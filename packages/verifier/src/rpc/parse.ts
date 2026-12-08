import { z } from "zod";

import { decodeBase58, isBase58Charset } from "../encoding/base58.js";
import { base64ToBytes, bytesToBase64 } from "../loader/upgrade_ix.js";
import { isCanonicalU64String, parseU64String } from "../encoding/u64.js";
import {
  RpcReaderError,
  type RpcAccountInfo,
  type RpcSignatureInfo,
  type RpcTransaction,
} from "./types.js";

const jsonRpcErrorSchema = z.object({
  code: z.number(),
  message: z.string(),
  data: z.unknown().optional(),
});

const jsonRpcEnvelopeSchema = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number(), z.null()]),
  result: z.unknown().optional(),
  error: jsonRpcErrorSchema.optional(),
});

const contextSchema = z.object({
  slot: z.union([z.number(), z.string()]),
});

const accountValueSchema = z.object({
  lamports: z.union([z.number(), z.string()]),
  owner: z.string(),
  executable: z.boolean(),
  data: z.union([
    z.tuple([z.string(), z.literal("base64")]),
    z.array(z.string()).min(2),
  ]),
});

function slotToBigInt(value: number | string, path: string): bigint {
  if (typeof value === "number") {
    if (!Number.isInteger(value) || !Number.isSafeInteger(value)) {
      throw new RpcReaderError(
        "invalid_response",
        `unsafe slot number at ${path}`,
        false,
      );
    }
    return BigInt(value);
  }
  if (!isCanonicalU64String(value)) {
    throw new RpcReaderError(
      "invalid_response",
      `non-canonical slot string at ${path}`,
      false,
    );
  }
  return parseU64String(value);
}

function mapRpcError(error: z.infer<typeof jsonRpcErrorSchema>): never {
  const message = error.message;
  const lower = message.toLowerCase();
  if (error.code === -32005 || lower.includes("rate limit")) {
    throw new RpcReaderError("rate_limit", message, true);
  }
  if (lower.includes("timed out") || lower.includes("timeout")) {
    throw new RpcReaderError("timeout", message, true);
  }
  if (lower.includes("unsupported") || lower.includes("version")) {
    throw new RpcReaderError("unsupported", message, false);
  }
  throw new RpcReaderError("unavailable", message, true);
}

export function unwrapJsonRpcResult(payload: unknown): unknown {
  const parsed = jsonRpcEnvelopeSchema.safeParse(payload);
  if (!parsed.success) {
    throw new RpcReaderError(
      "invalid_response",
      "response is not a JSON-RPC 2.0 envelope",
      false,
    );
  }
  if (parsed.data.error) {
    mapRpcError(parsed.data.error);
  }
  if (!("result" in parsed.data)) {
    throw new RpcReaderError(
      "invalid_response",
      "JSON-RPC response missing result",
      false,
    );
  }
  return parsed.data.result;
}

export function parseGetAccountInfoResult(result: unknown): RpcAccountInfo {
  const schema = z.object({
    context: contextSchema,
    value: accountValueSchema.nullable(),
  });
  const parsed = schema.safeParse(result);
  if (!parsed.success) {
    throw new RpcReaderError(
      "invalid_response",
      "getAccountInfo result shape is invalid",
      false,
    );
  }

  const contextSlot = slotToBigInt(parsed.data.context.slot, "context.slot");
  if (parsed.data.value === null) {
    return { contextSlot, value: null };
  }

  const rawData = parsed.data.value.data;
  const encoding = rawData[1];
  if (encoding !== "base64") {
    throw new RpcReaderError(
      "unsupported",
      `unsupported account data encoding: ${String(encoding)}`,
      false,
    );
  }

  return {
    contextSlot,
    value: {
      data: base64ToBytes(rawData[0]!),
      owner: parsed.data.value.owner,
      executable: parsed.data.value.executable,
      lamports: slotToBigInt(parsed.data.value.lamports, "value.lamports"),
    },
  };
}

export function parseGetSignaturesForAddressResult(
  result: unknown,
): RpcSignatureInfo[] {
  const schema = z.array(
    z.object({
      signature: z.string().min(1),
      slot: z.union([z.number(), z.string()]),
      err: z.unknown().nullable(),
      blockTime: z.number().nullable().optional(),
    }),
  );
  const parsed = schema.safeParse(result);
  if (!parsed.success) {
    throw new RpcReaderError(
      "invalid_response",
      "getSignaturesForAddress result shape is invalid",
      false,
    );
  }
  return parsed.data.map((entry) => ({
    signature: entry.signature,
    slot: slotToBigInt(entry.slot, "slot"),
    err: entry.err,
    blockTime: entry.blockTime ?? null,
  }));
}

export function parseGetTransactionResult(
  result: unknown,
): RpcTransaction | null {
  if (result === null) {
    return null;
  }

  const instructionSchema = z.object({
    programIdIndex: z.number().int().nonnegative(),
    accounts: z.array(z.number().int().nonnegative()),
    data: z.string().refine((value) => value === "" || isBase58Charset(value))
      .transform((value) => value === "" ? "" : bytesToBase64(decodeBase58(value))),
  });

  const schema = z.object({
    slot: z.union([z.number(), z.string()]),
    blockTime: z.number().nullable().optional(),
    version: z.union([z.literal("legacy"), z.number()]).optional(),
    meta: z
      .object({
        err: z.unknown().nullable(),
        fee: z.union([z.number(), z.string()]),
        logMessages: z.array(z.string()).nullable().optional(),
        innerInstructions: z
          .array(
            z.object({
              index: z.number().int().nonnegative(),
              instructions: z.array(
                instructionSchema.extend({
                  stackHeight: z.number().int().nullable().optional(),
                }),
              ),
            }),
          )
          .nullable()
          .optional(),
        loadedAddresses: z
          .object({
            writable: z.array(z.string()).optional(),
            readonly: z.array(z.string()).optional(),
          })
          .optional(),
      })
      .nullable(),
    transaction: z.object({
      signatures: z.array(z.string()).optional(),
      message: z.object({
        accountKeys: z.array(
          z.union([
            z.string(),
            z.object({
              pubkey: z.string(),
              signer: z.boolean().optional(),
              writable: z.boolean().optional(),
            }),
          ]),
        ),
        instructions: z.array(instructionSchema),
      }),
    }),
  });

  const parsed = schema.safeParse(result);
  if (!parsed.success) {
    throw new RpcReaderError(
      "invalid_response",
      "getTransaction result shape is invalid",
      false,
    );
  }

  const staticKeys = parsed.data.transaction.message.accountKeys.map((key) =>
    typeof key === "string" ? key : key.pubkey,
  );
  const loaded = parsed.data.meta?.loadedAddresses;
  const accountKeys = [
    ...staticKeys,
    ...(loaded?.writable ?? []),
    ...(loaded?.readonly ?? []),
  ];

  return {
    slot: slotToBigInt(parsed.data.slot, "slot"),
    blockTime: parsed.data.blockTime ?? null,
    version: parsed.data.version ?? "legacy",
    ...(parsed.data.transaction.signatures ? { signatures: parsed.data.transaction.signatures } : {}),
    meta: parsed.data.meta
      ? {
          err: parsed.data.meta.err,
          fee: slotToBigInt(parsed.data.meta.fee, "meta.fee"),
          accountKeys,
          logMessages: parsed.data.meta.logMessages ?? null,
          innerInstructions:
            parsed.data.meta.innerInstructions?.map((group) => ({
              index: group.index,
              instructions: group.instructions.map((ix) => {
                const normalized: {
                  programIdIndex: number;
                  accounts: number[];
                  data: string;
                  stackHeight?: number | null;
                } = {
                  programIdIndex: ix.programIdIndex,
                  accounts: ix.accounts,
                  data: ix.data,
                };
                if (ix.stackHeight !== undefined) {
                  normalized.stackHeight = ix.stackHeight;
                }
                return normalized;
              }),
            })) ?? null,
        }
      : null,
    message: {
      accountKeys: staticKeys,
      instructions: parsed.data.transaction.message.instructions,
    },
  };
}

export function parseGetSlotResult(result: unknown): bigint {
  if (typeof result === "number" || typeof result === "string") {
    return slotToBigInt(result, "slot");
  }
  throw new RpcReaderError(
    "invalid_response",
    "getSlot result must be a number or decimal string",
    false,
  );
}

export function parseGetGenesisHashResult(result: unknown): string {
  if (typeof result !== "string" || result.length === 0) {
    throw new RpcReaderError(
      "invalid_response",
      "getGenesisHash result must be a non-empty string",
      false,
    );
  }
  return result;
}
