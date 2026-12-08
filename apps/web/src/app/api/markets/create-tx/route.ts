import { hashRule, linkProgramToProgramData, parseRuleV1 } from "@resolution-desk/verifier";
import { PublicKey } from "@solana/web3.js";
import { NextResponse } from "next/server";

import { buildUnsignedTransaction, connectionFromRpcUrl } from "@/lib/desk/build-tx";
import {
  buildCreateMarketInstruction,
  deriveMarketPda,
  hexToBytes32,
  RESOLUTION_DESK_PROGRAM_ID,
} from "@/lib/desk/program";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type CreateTxBody = {
  operator?: string;
  resolver?: string;
  targetProgram?: string;
  targetProgramdata?: string;
  marketId?: string;
  startSlot?: string;
  endSlot?: string;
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

  if (config.cluster !== "local" && config.cluster !== "devnet") {
    return NextResponse.json({ ok: false, error: "Market writes require local or devnet configuration" }, { status: 403 });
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
    const rule = parseRuleV1({
      version: 1,
      market_type: "program_upgrade_in_window",
      market: {
        id: marketId.toString(), operator: operator.toBase58(), resolver: resolver.toBase58(),
        program_id: RESOLUTION_DESK_PROGRAM_ID.toBase58(), address: marketAddress.toBase58(),
      },
      network: { cluster: config.cluster, genesis_hash: config.genesisHash },
      target: { program: targetProgram.toBase58(), programdata: targetProgramdata.toBase58() },
      window: { start_slot: startSlot.toString(), end_slot: endSlot.toString() },
      predicate: "loader_v3_successful_upgrade_v1",
      evidence_policy: "finalized_loader_v3_v1",
      fallback: { on_inconclusive: "manual_review" },
    });
    const ruleHash = hexToBytes32(await hashRule(rule));
    const connection = connectionFromRpcUrl(config.rpcUrl);
    if (await connection.getGenesisHash() !== config.genesisHash) {
      return NextResponse.json({ ok: false, error: "RPC cluster mismatch" }, { status: 503 });
    }
    const target = await connection.getMultipleAccountsInfoAndContext(
      [targetProgram, targetProgramdata], { commitment: "finalized", dataSlice: { offset: 0, length: 45 } },
    );
    const [program, programdata] = target.value;
    if (!program?.executable || !programdata || programdata.executable) {
      throw new Error("Expected a live Loader-v3 Program and ProgramData pair");
    }
    const { programdata: linked } = linkProgramToProgramData({
      programOwner: program.owner.toBase58(), programDataOwner: programdata.owner.toBase58(),
      programData: program.data, programdataData: programdata.data,
      expectedProgramdataAddress: targetProgramdata.toBase58(),
    });
    const capturedDeploySlot = linked.slot;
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

    const built = await buildUnsignedTransaction({
      connection,
      feePayer: operator,
      instructions: [ix],
    });

    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      genesisHash: config.genesisHash,
      rule,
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
