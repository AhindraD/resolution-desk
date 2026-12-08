import { describe, expect, it } from "vitest";
import golden from "@resolution-desk/verifier/fixtures/golden-v1.json";

import {
  getReceiptByDigest,
  publishReceipt,
  resetReceiptDbForTests,
} from "./receipt-store";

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
  it("publishes idempotently by digest and round-trips JSON", async () => {
    const db = resetReceiptDbForTests();

    const first = await publishReceipt(matchEnvelope, { db });
    expect(first.digest).toBe(golden.receipt_hash);

    const second = await publishReceipt(matchEnvelope, { db });
    expect(second.created_at).toBe(first.created_at);

    const loaded = getReceiptByDigest(golden.receipt_hash, { db });
    expect(loaded?.envelope.settlement_observation?.comparison).toBe("MATCH");
    expect(loaded?.envelope.receipt_core.evaluation.verdict).toBe("YES");
  });

  it("rejects digest mismatches and unknown fields", async () => {
    const db = resetReceiptDbForTests();

    await expect(
      publishReceipt(
        {
          receipt_core: golden.receipt_core,
          receipt_hash: "0".repeat(64),
        },
        { db },
      ),
    ).rejects.toMatchObject({ code: "DIGEST_MISMATCH" });

    await expect(
      publishReceipt(
        {
          receipt_core: { ...golden.receipt_core, unexpected: true },
          receipt_hash: golden.receipt_hash,
        },
        { db },
      ),
    ).rejects.toMatchObject({ code: "INVALID_ENVELOPE" });
  });
});
