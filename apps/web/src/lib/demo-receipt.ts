import {
  type ReceiptEnvelopeV1,
  parseReceiptEnvelopeV1,
} from "@resolution-desk/verifier";
import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";

/** Stable demo id used by `/r/demo` and operator publish smoke. */
export const DEMO_RECEIPT_ID = "demo";

export function buildDemoEnvelope(
  comparison: "MATCH" | "MISMATCH" | "PENDING" = "MATCH",
): ReceiptEnvelopeV1 {
  if (comparison === "PENDING") {
    return parseReceiptEnvelopeV1({
      receipt_core: golden.receipt_core,
      receipt_hash: golden.receipt_hash,
      settlement_observation: {
        confirmation: "pending",
        comparison: "PENDING",
      },
    });
  }

  if (comparison === "MISMATCH") {
    return parseReceiptEnvelopeV1({
      receipt_core: golden.receipt_core,
      receipt_hash: golden.receipt_hash,
      settlement_observation: {
        confirmation: "confirmed_finalized",
        signature: "settle-signature-staged-mismatch",
        outcome: "NO",
        comparison: "MISMATCH",
      },
    });
  }

  return parseReceiptEnvelopeV1({
    receipt_core: golden.receipt_core,
    receipt_hash: golden.receipt_hash,
    settlement_observation: {
      confirmation: "confirmed_finalized",
      signature: "settle-signature-fixture-v1",
      outcome: "YES",
      comparison: "MATCH",
    },
  });
}
