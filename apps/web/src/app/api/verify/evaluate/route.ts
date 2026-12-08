import { NextResponse } from "next/server";
import {
  collectAndEvaluateProgramUpgrade,
  parseRuleV1,
  type RuleV1,
} from "@resolution-desk/verifier";

import { createJsonRpcReader } from "@/lib/desk/json-rpc-reader";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type EvaluateBody = {
  rule?: unknown;
  expectedGenesisHash?: string;
  anchorPreWindow?: boolean;
};

function serializeResult(
  result: Awaited<ReturnType<typeof collectAndEvaluateProgramUpgrade>>,
) {
  return {
    finalized_context_slot: result.finalizedContextSlot.toString(),
    verdict: result.verdict,
    checks: result.checks.map((check) => ({
      id: check.id,
      status: check.status,
      reason: check.reason,
      references: check.references.map((ref) => ({
        kind: ref.kind,
        value: ref.value,
        ...(ref.slot !== undefined ? { slot: ref.slot.toString() } : {}),
      })),
    })),
    coverage_gaps: result.coverage_gaps.map((gap) => ({
      start_slot: gap.start_slot,
      end_slot: gap.end_slot,
      reason: gap.reason,
    })),
    qualifying_upgrades: result.qualifyingUpgrades.map((upgrade) => ({
      signature: upgrade.signature,
      slot: upgrade.slot.toString(),
      instruction_index: upgrade.instructionIndex,
      inner: upgrade.inner,
    })),
  };
}

export async function POST(request: Request) {
  const config = readRpcConfig();
  if (!config.ok) {
    return NextResponse.json(
      { ok: false, code: config.code, error: config.error },
      { status: 503 },
    );
  }

  let body: EvaluateBody;
  try {
    body = (await request.json()) as EvaluateBody;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be JSON" },
      { status: 400 },
    );
  }

  let rule: RuleV1;
  try {
    rule = parseRuleV1(body.rule);
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: "INVALID_RULE",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 400 },
    );
  }

  const expectedGenesisHash =
    body.expectedGenesisHash?.trim() || config.genesisHash;
  const anchorPreWindow = body.anchorPreWindow !== false;
  const rpc = createJsonRpcReader({
    rpcUrl: config.rpcUrl,
    timeoutMs: 20_000,
  });

  // Prefer archive URL for history when configured.
  const archiveUrl = process.env.SOLANA_ARCHIVE_RPC_URL?.trim();
  const historyRpc = archiveUrl
    ? createJsonRpcReader({ rpcUrl: archiveUrl, timeoutMs: 20_000 })
    : rpc;

  try {
    const result = await collectAndEvaluateProgramUpgrade({
      rpc: {
        getGenesisHash: () => rpc.getGenesisHash(),
        getSlot: (c) => rpc.getSlot(c),
        getAccountInfo: (a, c) => rpc.getAccountInfo(a, c),
        getSignaturesForAddress: (a, o) =>
          historyRpc.getSignaturesForAddress(a, o),
        getTransaction: (s, o) => historyRpc.getTransaction(s, o),
      },
      rule,
      expectedGenesisHash,
      anchorPreWindow,
    });

    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      evaluation: serializeResult(result),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: "EVALUATION_FAILED",
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 502 },
    );
  }
}
