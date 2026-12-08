import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { buildUnsignedTransaction, connectionFromRpcUrl } from "@/lib/desk/build-tx";
import { decodeMarketAccount } from "@/lib/desk/market-account";
import { buildSettleInstruction, deriveMarketPda, hexToBytes32, RESOLUTION_DESK_PROGRAM_ID } from "@/lib/desk/program";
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

  if (config.cluster !== "local" && config.cluster !== "devnet") {
    return NextResponse.json({ ok: false, error: "Market writes require local or devnet configuration" }, { status: 403 });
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
    if (await connection.getGenesisHash() !== config.genesisHash) {
      return NextResponse.json({ ok: false, error: "RPC cluster mismatch" }, { status: 503 });
    }
    const snapshot = await connection.getAccountInfoAndContext(market, "finalized");
    const account = snapshot.value;
    if (!account?.owner.equals(RESOLUTION_DESK_PROGRAM_ID) || account.executable) {
      return NextResponse.json({ ok: false, error: "Finalized Market account is unavailable" }, { status: 404 });
    }
    const current = decodeMarketAccount(account.data);
    const [expectedAddress, bump] = deriveMarketPda(new PublicKey(current.operator), current.marketId);
    if (!expectedAddress.equals(market) || current.bump !== bump || current.resolver !== resolver.toBase58()) {
      return NextResponse.json({ ok: false, error: "Wallet is not the designated resolver for this market" }, { status: 403 });
    }
    if (current.settlement.status === "settled") {
      return NextResponse.json({
        ok: false, code: "ALREADY_SETTLED", error: "Market is already settled",
        outcome: current.settlement.outcome, receiptHash: current.settlement.receiptHash,
      }, { status: 409 });
    }
    if (BigInt(snapshot.context.slot) <= current.endSlot) {
      return NextResponse.json({ ok: false, error: "Market cutoff has not finalized" }, { status: 409 });
    }
    const built = await buildUnsignedTransaction({
      connection,
      feePayer: resolver,
      instructions: [ix],
    });

    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      genesisHash: config.genesisHash,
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
