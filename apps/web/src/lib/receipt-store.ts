import { asc, desc, eq } from "drizzle-orm";

import {
  type ReceiptEnvelopeV1,
  hashReceiptCore,
  hashRule,
  parseReceiptEnvelopeV1,
} from "@resolution-desk/verifier";

import { getReceiptDb, type ReceiptDb } from "./db/client";
import { receipts } from "./db/schema";

export type StoredReceipt = {
  digest: string;
  envelope: ReceiptEnvelopeV1;
  created_at: string;
};

export class ReceiptStoreError extends Error {
  constructor(
    readonly code: "INVALID_ENVELOPE" | "DIGEST_MISMATCH",
    message: string,
  ) {
    super(message);
    this.name = "ReceiptStoreError";
  }
}

export async function validateReceiptForStorage(input: unknown): Promise<ReceiptEnvelopeV1> {
  let envelope: ReceiptEnvelopeV1;
  try {
    envelope = parseReceiptEnvelopeV1(input);
  } catch (error) {
    throw new ReceiptStoreError(
      "INVALID_ENVELOPE",
      error instanceof Error ? error.message : "Invalid receipt envelope",
    );
  }
  const core = envelope.receipt_core;
  if (
    await hashReceiptCore(core) !== envelope.receipt_hash ||
    await hashRule(core.rule) !== core.rule_hash
  ) {
    throw new ReceiptStoreError("DIGEST_MISMATCH", "Receipt digest or committed rule digest does not match");
  }
  return envelope;
}

export async function publishReceipt(input: unknown, options?: { db?: ReceiptDb }): Promise<StoredReceipt> {
  const envelope = await validateReceiptForStorage(input);
  const db = options?.db ?? getReceiptDb();
  const digest = envelope.receipt_hash;

  await db.insert(receipts).values({ digest, envelope }).onConflictDoNothing({ target: receipts.digest });
  const stored = await getReceiptByDigest(digest, { db });
  if (!stored) throw new Error("Published receipt could not be read");
  return stored;
}

export async function getReceiptByDigest(digest: string, options?: { db?: ReceiptDb }): Promise<StoredReceipt | null> {
  if (!/^[0-9a-f]{64}$/.test(digest)) return null;
  const db = options?.db ?? getReceiptDb();
  const [row] = await db.select().from(receipts).where(eq(receipts.digest, digest)).limit(1);
  if (!row) return null;
  return {
    digest: row.digest,
    envelope: parseReceiptEnvelopeV1(row.envelope),
    created_at: row.createdAt.toISOString(),
  };
}

export async function listReceiptDigests(limit = 50, options?: { db?: ReceiptDb }): Promise<string[]> {
  const db = options?.db ?? getReceiptDb();
  const rows = await db.select({ digest: receipts.digest }).from(receipts)
    .orderBy(desc(receipts.createdAt), asc(receipts.digest)).limit(limit);
  return rows.map((row) => row.digest);
}
