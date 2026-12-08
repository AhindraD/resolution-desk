import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { buildUnsignedTransaction, connectionFromRpcUrl } from "@/lib/desk/build-tx";
import { buildSettleInstruction, hexToBytes32 } from "@/lib/desk/program";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type SettleTxBody = {
  resolver?: string;
  market?: string;
  outcome?: string;
  receiptHash?: string;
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

export async function POST(request: Request) {
  const config = readRpcConfig();
  if (!config.ok) {
    return NextResponse.json(
      { ok: false, code: config.code, error: config.error },
      { status: 503 },
    );
  }

  let body: SettleTxBody;
  try {
    body = (await request.json()) as SettleTxBody;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be JSON" },
      { status: 400 },
    );
  }

  try {
    const resolver = parsePubkey("resolver", body.resolver);
    const market = parsePubkey("market", body.market);
    const outcomeRaw = (body.outcome ?? "").trim().toUpperCase();
    if (outcomeRaw !== "YES" && outcomeRaw !== "NO") {
      throw new Error("outcome must be YES or NO");
    }
    const receiptHash = hexToBytes32(body.receiptHash ?? "");

    const ix = buildSettleInstruction({
      resolver,
      market,
      outcome: outcomeRaw,
      receiptHash,
    });

    const connection = connectionFromRpcUrl(config.rpcUrl);
    const built = await buildUnsignedTransaction({
      connection,
      feePayer: resolver,
      instructions: [ix],
    });

    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      marketAddress: market.toBase58(),
      outcome: outcomeRaw,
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
