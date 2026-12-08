import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { connectionFromRpcUrl } from "@/lib/desk/build-tx";
import { decodeMarketAccount, marketToJson } from "@/lib/desk/market-account";
import { RESOLUTION_DESK_PROGRAM_ID } from "@/lib/desk/program";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ address: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const config = readRpcConfig();
  if (!config.ok) {
    return NextResponse.json(
      { ok: false, code: config.code, error: config.error },
      { status: 503 },
    );
  }

  const { address } = await context.params;
  let marketKey: PublicKey;
  try {
    marketKey = new PublicKey(address);
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_ADDRESS", error: "Invalid market address" },
      { status: 400 },
    );
  }

  const connection = connectionFromRpcUrl(config.rpcUrl);
  const info = await connection.getAccountInfo(marketKey, "finalized");
  if (!info) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND", error: "Market account not found" },
      { status: 404 },
    );
  }
  if (!info.owner.equals(RESOLUTION_DESK_PROGRAM_ID)) {
    return NextResponse.json(
      {
        ok: false,
        code: "WRONG_OWNER",
        error: "Account is not owned by Resolution Desk",
      },
      { status: 422 },
    );
  }

  try {
    const market = decodeMarketAccount(info.data);
    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      address: marketKey.toBase58(),
      lamports: info.lamports,
      market: marketToJson(market),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: "DECODE_FAILED",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 422 },
    );
  }
}
