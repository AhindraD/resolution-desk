import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { buildDemoEnvelope } from "../../apps/web/src/lib/demo-receipt";
import { getReceiptByDigest, getReceiptDb, publishReceipt } from "../../apps/web/src/lib/receipt-store";

describe("receipt database", () => {
  it("preserves the first publication across two connections and reopen", async () => {
    const directory = mkdtempSync(join(tmpdir(), "resolution-desk-receipts-"));
    const path = join(directory, "receipts.sqlite");
    const first = getReceiptDb(path);
    const second = new DatabaseSync(path);
    try {
      const match = buildDemoEnvelope("MATCH");
      const pending = buildDemoEnvelope("PENDING");
      const publications = await Promise.all([
        publishReceipt(match, { db: first }),
        publishReceipt(pending, { db: second }),
      ]);
      expect(publications[0]).toEqual(publications[1]);
      const reopened = new DatabaseSync(path, { readOnly: true });
      try {
        expect(getReceiptByDigest(match.receipt_hash, { db: reopened })).toEqual(publications[0]);
        expect(reopened.prepare("SELECT sqlite_version() AS version").get()?.version).toMatch(/^3\./);
      } finally {
        reopened.close();
      }
    } finally {
      first.close();
      second.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
