import { describe, expect, it } from "vitest";
import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";

import { validateReceiptForStorage } from "./receipt-store";

const matchEnvelope = {
  receipt_core: golden.receipt_core,
  receipt_hash: golden.receipt_hash,
  settlement_observation: {
    confirmation: "confirmed_finalized" as const,
    signature: "settle-signature-fixture-v1",
    outcome: "YES" as const,
    comparison: "MATCH" as const,
  },
};

describe("receipt store", () => {
  it("validates a matching receipt envelope", async () => {
    await expect(validateReceiptForStorage(matchEnvelope)).resolves.toEqual(matchEnvelope);
  });

  it("rejects digest mismatches and unknown fields", async () => {
    await expect(
      validateReceiptForStorage(
        {
          receipt_core: golden.receipt_core,
          receipt_hash: "0".repeat(64),
        },
      ),
    ).rejects.toMatchObject({ code: "DIGEST_MISMATCH" });

    await expect(
      validateReceiptForStorage(
        {
          receipt_core: { ...golden.receipt_core, unexpected: true },
          receipt_hash: golden.receipt_hash,
        },
      ),
    ).rejects.toMatchObject({ code: "INVALID_ENVELOPE" });
  });
});
