import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { describe, expect, it } from "vitest";

import { importSqliteReceipts } from "../../apps/web/scripts/import-sqlite";
import { createReceiptConnection } from "../../apps/web/src/lib/db/client";
import { receipts } from "../../apps/web/src/lib/db/schema";
import { buildDemoEnvelope } from "../../apps/web/src/lib/demo-receipt";
import { getReceiptByDigest, listReceiptDigests, publishReceipt } from "../../apps/web/src/lib/receipt-store";

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Run the integration suite with the disposable PostgreSQL wrapper");
  return createReceiptConnection(url);
}

describe("PostgreSQL receipt database", () => {
  it("preserves legacy receipts, then handles concurrent idempotent publication across connections", async () => {
    const directory = mkdtempSync(join(tmpdir(), "resolution-desk-import-"));
    const path = join(directory, "legacy.sqlite");
    const first = connect();
    const second = connect();
    try {
      const match = buildDemoEnvelope("MATCH");
      const pending = buildDemoEnvelope("PENDING");
      const createdAt = "2026-12-08T12:00:00.000Z";
      const source = new DatabaseSync(path);
      try {
        source.exec("CREATE TABLE receipts (digest TEXT PRIMARY KEY, envelope_json TEXT, created_at TEXT)");
        const insert = source.prepare("INSERT INTO receipts VALUES (?, ?, ?)");
        insert.run(match.receipt_hash, JSON.stringify(match), createdAt);
        insert.run("zz", JSON.stringify(match), createdAt);
      } finally {
        source.close();
      }

      await expect(importSqliteReceipts(path, first.db)).rejects.toThrow("Legacy receipt digest");
      expect(await getReceiptByDigest(match.receipt_hash, { db: second.db })).toBeNull();
      const repair = new DatabaseSync(path);
      try {
        repair.prepare("DELETE FROM receipts WHERE digest = ?").run("zz");
      } finally {
        repair.close();
      }
      expect(await importSqliteReceipts(path, first.db)).toEqual({ imported: 1, skipped: 0 });
      expect(await importSqliteReceipts(path, first.db)).toEqual({ imported: 0, skipped: 1 });
      expect(await getReceiptByDigest(match.receipt_hash, { db: second.db })).toEqual({
        digest: match.receipt_hash, envelope: match, created_at: createdAt,
      });

      const core = { ...match.receipt_core, verifier_version: "1.0.0-test" };
      const { hashReceiptCore } = await import("../../packages/verifier/src/hash/canonical");
      const digest = await hashReceiptCore(core);
      const publications = await Promise.all([
        publishReceipt({ ...match, receipt_core: core, receipt_hash: digest }, { db: first.db }),
        publishReceipt({ ...pending, receipt_core: core, receipt_hash: digest }, { db: second.db }),
      ]);
      expect(publications[0]).toEqual(publications[1]);
      expect(await getReceiptByDigest(digest, { db: second.db })).toEqual(publications[0]);
      expect(await listReceiptDigests(1, { db: second.db })).toEqual([digest]);
      await expect(first.db.update(receipts).set({ envelope: pending })).rejects.toMatchObject({ cause: { code: "42501" } });
      await expect(first.db.delete(receipts)).rejects.toMatchObject({ cause: { code: "42501" } });
      await expect(first.db.insert(receipts).values({ digest: "bad", envelope: match })).rejects.toMatchObject({ cause: { code: "23514" } });
      await expect(first.db.insert(receipts).values({ digest: "f".repeat(64), envelope: match })).rejects.toMatchObject({ cause: { code: "23514" } });
    } finally {
      await Promise.all([first.close(), second.close()]);
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
