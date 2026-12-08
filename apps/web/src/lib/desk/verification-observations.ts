import {
  collectAndEvaluateProgramUpgrade,
  type ReceiptCoreV1,
} from "@resolution-desk/verifier";

import { createJsonRpcReader, type RpcObservation } from "./json-rpc-reader";
import { verifyMarketAnchor } from "./market-anchor";
import { marketToJson } from "./market-account";

export function serializeEvaluation(result: Awaited<ReturnType<typeof collectAndEvaluateProgramUpgrade>>): ReceiptCoreV1["evaluation"] {
  return {
    finalized_context_slot: result.finalizedContextSlot.toString(),
    verdict: result.verdict,
    checks: result.checks.map((check) => ({
      ...check,
      references: check.references.map(({ slot, ...reference }) => ({
        ...reference,
        ...(slot === undefined ? {} : { slot: slot.toString() }),
      })),
    })),
    coverage_gaps: result.coverage_gaps,
  };
}

export async function recomputeReceiptEvidence(core: ReceiptCoreV1, observations: RpcObservation[]) {
  const records = new Map<string, unknown[]>();
  for (const { method, params, result } of observations) {
    const key = JSON.stringify([method, params]);
    const values = records.get(key) ?? [];
    values.push(result);
    records.set(key, values);
  }
  const rpc = createJsonRpcReader({
    rpcUrl: "/api/verify/evaluate",
    fetchImpl: async (_url, init) => {
      const { method, params, id } = JSON.parse(String(init?.body));
      const values = records.get(JSON.stringify([method, params]));
      if (!values?.length) return new Response(null, { status: 503 });
      return Response.json({ jsonrpc: "2.0", id, result: values.shift() });
    },
  });
  const { rule } = core;
  const genesisHash = rule.network.genesis_hash;
  const verified = await verifyMarketAnchor({
    rpc, rule, signature: core.anchor.signature, cluster: rule.network.cluster, genesisHash,
  });
  if (verified.ruleHash !== core.rule_hash || verified.anchor.slot !== core.anchor.slot) {
    throw new Error("Finalized anchor differs from the published receipt");
  }
  const result = await collectAndEvaluateProgramUpgrade({
    rpc, rule, expectedGenesisHash: genesisHash, anchorPreWindow: true,
    anchorCreationSlot: verified.market.creationSlot,
  });
  return { evaluation: serializeEvaluation(result), market: marketToJson(verified.market) };
}

