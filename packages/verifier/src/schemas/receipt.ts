import { z } from "zod";

import {
  sha256HexSchema,
  solanaAddressSchema,
  u64StringKeepSchema,
} from "./primitives.js";
import { ruleV1Schema } from "./rule.js";

export const checkStatusSchema = z.enum([
  "pass",
  "fail",
  "unknown",
  "not_applicable",
]);

export const evidenceVerdictSchema = z.enum([
  "PENDING",
  "INVALID_RULE",
  "YES",
  "NO",
  "INCONCLUSIVE",
]);

export const settlementComparisonSchema = z.enum([
  "MATCH",
  "MISMATCH",
  "PENDING",
  "UNVERIFIABLE",
]);

export const checkIdSchema = z.enum([
  "cluster",
  "rule_hash",
  "anchor",
  "close",
  "target_linkage",
  "lifecycle",
  "qualifying_upgrade",
  "archive_coverage",
  "settlement",
]);

export const evidenceReferenceSchema = z.strictObject({
  kind: z.enum(["transaction", "account", "slot_range", "note"]),
  value: z.string().min(1),
  slot: u64StringKeepSchema.optional(),
});

export const checkResultSchema = z.strictObject({
  id: checkIdSchema,
  status: checkStatusSchema,
  reason: z.string().min(1),
  references: z.array(evidenceReferenceSchema),
});

export const coverageGapSchema = z.strictObject({
  start_slot: u64StringKeepSchema,
  end_slot: u64StringKeepSchema,
  reason: z.string().min(1),
});

export const receiptCoreV1Schema = z.strictObject({
  version: z.literal(1),
  rule: ruleV1Schema,
  rule_hash: sha256HexSchema,
  anchor: z.strictObject({
    signature: z.string().min(1),
    slot: u64StringKeepSchema,
  }),
  evaluation: z.strictObject({
    finalized_context_slot: u64StringKeepSchema,
    verdict: evidenceVerdictSchema,
    checks: z.array(checkResultSchema),
    coverage_gaps: z.array(coverageGapSchema),
  }),
  verifier_version: z.string().min(1),
});

export const settlementObservationSchema = z.strictObject({
  confirmation: z.enum([
    "confirmed_finalized",
    "pending",
    "missing",
    "unreadable",
  ]),
  signature: z.string().min(1).optional(),
  outcome: z.enum(["YES", "NO"]).optional(),
  comparison: settlementComparisonSchema,
  market_address: solanaAddressSchema.optional(),
});

export const receiptEnvelopeV1Schema = z.strictObject({
  receipt_core: receiptCoreV1Schema,
  receipt_hash: sha256HexSchema,
  settlement_observation: settlementObservationSchema.optional(),
});

export type ReceiptCoreV1 = z.infer<typeof receiptCoreV1Schema>;
export type ReceiptEnvelopeV1 = z.infer<typeof receiptEnvelopeV1Schema>;

export function parseReceiptCoreV1(input: unknown): ReceiptCoreV1 {
  return receiptCoreV1Schema.parse(input);
}

export function parseReceiptEnvelopeV1(input: unknown): ReceiptEnvelopeV1 {
  return receiptEnvelopeV1Schema.parse(input);
}
