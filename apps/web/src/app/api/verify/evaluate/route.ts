import { NextResponse } from "next/server";
import {
  collectAndEvaluateProgramUpgrade,
  hashReceiptCore,
  parseReceiptCoreV1,
  VERIFIER_VERSION,
  parseRuleV1,
  type RuleV1,
} from "@resolution-desk/verifier";

import { createJsonRpcReader, type RpcObservation } from "@/lib/desk/json-rpc-reader";
import { InvalidAnchorError, verifyMarketAnchor } from "@/lib/desk/market-anchor";
import { marketToJson } from "@/lib/desk/market-account";
import { serializeEvaluation } from "@/lib/desk/verification-observations";
import { readBoundedJson, RequestBodyTooLarge } from "@/lib/request-json";
import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

type EvaluateBody = {
  rule?: unknown;
  anchorSignature?: unknown;
  includeObservations?: unknown;
};

let activeEvaluations = 0;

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
    body = (await readBoundedJson(request, 8_192)) as EvaluateBody;
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) {
      return NextResponse.json({ ok: false, code: "REQUEST_TOO_LARGE" }, { status: 413 });
    }
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be JSON" },
      { status: 400 },
    );
  }

  let rule: RuleV1;
  try {
    rule = parseRuleV1(body?.rule);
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

  const anchorSignature = body?.anchorSignature;
  if (typeof anchorSignature !== "string" || anchorSignature.length > 88) {
    return NextResponse.json({ ok: false, error: "A finalized creation signature is required" }, { status: 400 });
  }
  if (activeEvaluations >= 4) {
    return NextResponse.json({ ok: false, error: "Verification is busy. Retry shortly." }, { status: 429 });
  }
  const deadline = AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]);
  const observations: RpcObservation[] = [];
  let observationBytes = 0;
  function observe(observation: RpcObservation) {
    if (body.includeObservations !== true || observationBytes > 2_000_000) return;
    observationBytes += JSON.stringify(observation).length;
    if (observationBytes <= 2_000_000) observations.push(observation);
  }
  const rpc = createJsonRpcReader({
    rpcUrl: config.rpcUrl,
    timeoutMs: 5_000, signal: deadline, observe,
  });

  // Prefer archive URL for history when configured.
  const archiveUrl = process.env.SOLANA_ARCHIVE_RPC_URL?.trim();
  const historyRpc = archiveUrl
    ? createJsonRpcReader({ rpcUrl: archiveUrl, timeoutMs: 5_000, signal: deadline, observe })
    : rpc;

  activeEvaluations += 1;
  try {
    if (historyRpc !== rpc && await historyRpc.getGenesisHash() !== config.genesisHash) {
      throw new Error("Archive RPC network mismatch");
    }
    const verified = await verifyMarketAnchor({
      rpc: { ...rpc, getTransaction: historyRpc.getTransaction }, rule, signature: anchorSignature,
      genesisHash: config.genesisHash, cluster: config.cluster,
    });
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
      expectedGenesisHash: config.genesisHash,
      anchorPreWindow: true,
      anchorCreationSlot: verified.market.creationSlot,
    });

    const evaluation = serializeEvaluation(result);
    const core = parseReceiptCoreV1({
      version: 1,
      rule,
      rule_hash: verified.ruleHash,
      anchor: verified.anchor,
      evaluation,
      verifier_version: VERIFIER_VERSION,
    });
    return NextResponse.json({
      ok: true,
      cluster: config.cluster,
      evaluation,
      envelope: { receipt_core: core, receipt_hash: await hashReceiptCore(core) },
      market: marketToJson(verified.market),
      ...(body.includeObservations === true && observationBytes <= 2_000_000 ? { observations } : {}),
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        code: error instanceof InvalidAnchorError ? "INVALID_RULE" : "EVALUATION_UNAVAILABLE",
        error: error instanceof InvalidAnchorError ? error.message : "Finalized evidence is unavailable. Retry verification.",
      },
      { status: error instanceof InvalidAnchorError ? 422 : 503 },
    );
  } finally {
    activeEvaluations -= 1;
  }
}
