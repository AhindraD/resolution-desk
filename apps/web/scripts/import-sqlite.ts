import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { pathToFileURL } from "node:url";

import { createReceiptConnection, type ReceiptDb } from "../src/lib/db/client";
import { receipts } from "../src/lib/db/schema";
import { validateReceiptForStorage } from "../src/lib/receipt-store";

export async function importSqliteReceipts(path: string, db: ReceiptDb) {
  const source = new DatabaseSync(path, { readOnly: true });
  try {
    return await db.transaction(async (tx) => {
      let imported = 0;
      let skipped = 0;
      const rows = source.prepare("SELECT digest, envelope_json, created_at FROM receipts ORDER BY digest").iterate();
      for (const row of rows) {
        if (typeof row.digest !== "string" || typeof row.envelope_json !== "string" || typeof row.created_at !== "string") {
          throw new Error("Legacy receipt row has invalid column values");
        }
        const envelope = await validateReceiptForStorage(JSON.parse(row.envelope_json));
        const createdAt = new Date(row.created_at);
        if (envelope.receipt_hash !== row.digest || Number.isNaN(createdAt.getTime())) {
          throw new Error("Legacy receipt digest or publication timestamp is invalid");
        }
        const inserted = await tx.insert(receipts).values({ digest: row.digest, envelope, createdAt })
          .onConflictDoNothing({ target: receipts.digest })
          .returning({ digest: receipts.digest });
        if (inserted.length) imported += 1;
        else skipped += 1;
      }
      return { imported, skipped };
    });
  } finally {
    source.close();
  }
}

async function main() {
  const path = process.argv[2];
  const url = process.env.DATABASE_URL;
  if (!path || !url) throw new Error("Set DATABASE_URL and pass the legacy SQLite file path");
  const connection = createReceiptConnection(url);
  try {
    const result = await importSqliteReceipts(resolve(process.env.INIT_CWD ?? process.cwd(), path), connection.db);
    console.log(`Imported ${result.imported} receipt(s); skipped ${result.skipped} existing digest(s).`);
  } finally {
    await connection.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(() => {
    console.error("Import failed. Check the source path, receipt validity, and PostgreSQL connection and migration.");
    process.exitCode = 1;
  });
}
