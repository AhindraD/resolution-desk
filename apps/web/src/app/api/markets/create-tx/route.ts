import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { buildUnsignedTransaction, connectionFromRpcUrl } from "@/lib/desk/build-tx";
import {
  buildCreateMarketInstruction,
  deriveMarketPda,
  hexToBytes32,
} from "@/lib/desk/program";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type CreateTxBody = {
  operator?: string;
  resolver?: string;
  targetProgram?: string;
  targetProgramdata?: string;
  marketId?: string;
  ruleHash?: string;
  startSlot?: string;
  endSlot?: string;
  capturedDeploySlot?: string;
};

function parsePubkey(label: string, value: string | undefined): PublicKey {
  if (!value?.trim()) {
    throw new Error(`${label} is required`);
  }
  try {
    return new PublicKey(value.trim());
  } catch {
    throw new Error(`${label} is not a valid base58 public key`);
  }
}

function parseU64(label: string, value: string | undefined): bigint {
  if (!value?.trim() || !/^(0|[1-9][0-9]*)$/.test(value.trim())) {
    throw new Error(`${label} must be an unsigned decimal string`);
  }
  const n = BigInt(value.trim());
  if (n > 0xffff_ffff_ffff_ffffn) {
    throw new Error(`${label} exceeds u64`);
  }
  return n;
}

export async function POST(request: Request) {
  const config = readRpcConfig();
  if (!config.ok) {
    return NextResponse.json(
      { ok: false, code: config.code, error: config.error },
      { status: 503 },
    );
  }

  let body: CreateTxBody;
  try {
    body = (await request.json()) as CreateTxBody;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be JSON" },
      { status: 400 },
    );
  }

  try {
    const operator = parsePubkey("operator", body.operator);
    const resolver = parsePubkey("resolver", body.resolver);
    const targetProgram = parsePubkey("targetProgram", body.targetProgram);
    const targetProgramdata = parsePubkey(
      "targetProgramdata",
      body.targetProgramdata,
    );
    const marketId = parseU64("marketId", body.marketId);
    const startSlot = parseU64("startSlot", body.startSlot);
    const endSlot = parseU64("endSlot", body.endSlot);
    const capturedDeploySlot = parseU64(
      "capturedDeploySlot",
      body.capturedDeploySlot,
    );
    const ruleHash = hexToBytes32(body.ruleHash ?? "");

    if (!(startSlot < endSlot)) {
      return NextResponse.json(
        {
          ok: false,
          code: "INVALID_WINDOW",
          error: "startSlot must be strictly less than endSlot",
        },
        { status: 400 },
      );
    }

    const [marketAddress] = deriveMarketPda(operator, marketId);
    const ix = buildCreateMarketInstruction({
      marketId,
      ruleHash,
      startSlot,
      endSlot,
      capturedDeploySlot,
      operator,
      resolver,
      targetProgram,
      targetProgramdata,
    });

    const connection = connectionFromRpcUrl(config.rpcUrl);
    const built = await buildUnsignedTransaction({
      connection,
      feePayer: operator,
      instructions: [ix],
    });

    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      marketAddress: marketAddress.toBase58(),
      ...built,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_REQUEST",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 400 },
    );
  }
}
