import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

import {
  type ReceiptEnvelopeV1,
  hashReceiptCore,
  parseReceiptEnvelopeV1,
} from "@resolution-desk/verifier";

export type StoredReceipt = {
  digest: string;
  envelope: ReceiptEnvelopeV1;
  created_at: string;
};

type ReceiptRow = {
  digest: string;
  envelope_json: string;
  created_at: string;
};

let cached: { path: string; db: DatabaseSync } | null = null;

function resolveDbPath(raw: string | undefined): string {
  const value = (raw ?? "./data/receipts.sqlite").trim();
  if (value === ":memory:") {
    return ":memory:";
  }
  if (isAbsolute(value)) {
    return value;
  }
  // Keep relative paths under ./data so Turbopack tracing stays scoped.
  const normalized = value.replace(/^\.\/?/, "");
  const underData = normalized.startsWith("data/")
    ? normalized.slice("data/".length)
    : normalized;
  return join(process.cwd(), "data", underData);
}

function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS receipts (
      digest TEXT PRIMARY KEY NOT NULL,
      envelope_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return db;
}

export function getReceiptDb(pathOverride?: string): DatabaseSync {
  const path = resolveDbPath(pathOverride ?? process.env.RECEIPT_DB_PATH);
  if (cached && cached.path === path) {
    return cached.db;
  }
  if (cached && cached.path === ":memory:" && path === ":memory:") {
    return cached.db;
  }
  const db = openDatabase(path);
  cached = { path, db };
  return db;
}

/** Test helper: force a fresh in-memory database. */
export function resetReceiptDbForTests(): DatabaseSync {
  cached = null;
  process.env.RECEIPT_DB_PATH = ":memory:";
  return getReceiptDb(":memory:");
}

export class ReceiptStoreError extends Error {
  readonly code: "INVALID_ENVELOPE" | "DIGEST_MISMATCH";

  constructor(code: "INVALID_ENVELOPE" | "DIGEST_MISMATCH", message: string) {
    super(message);
    this.name = "ReceiptStoreError";
    this.code = code;
  }
}

export async function publishReceipt(
  envelopeInput: unknown,
  options?: { db?: DatabaseSync },
): Promise<StoredReceipt> {
  let envelope: ReceiptEnvelopeV1;
  try {
    envelope = parseReceiptEnvelopeV1(envelopeInput);
  } catch (error) {
    throw new ReceiptStoreError(
      "INVALID_ENVELOPE",
      error instanceof Error ? error.message : "Invalid receipt envelope",
    );
  }

  const computed = await hashReceiptCore(envelope.receipt_core);
  if (computed !== envelope.receipt_hash) {
    throw new ReceiptStoreError(
      "DIGEST_MISMATCH",
      "receipt_hash does not match recomputed receipt core digest",
    );
  }

  const digest = envelope.receipt_hash;
  const db = options?.db ?? getReceiptDb();
  const created_at = new Date().toISOString();

  const existing = db
    .prepare(
      "SELECT digest, envelope_json, created_at FROM receipts WHERE digest = ?",
    )
    .get(digest) as ReceiptRow | undefined;

  if (existing) {
    const existingEnvelope = parseReceiptEnvelopeV1(
      JSON.parse(existing.envelope_json) as unknown,
    );
    return {
      digest: existing.digest,
      envelope: existingEnvelope,
      created_at: existing.created_at,
    };
  }

  db.prepare(
    "INSERT INTO receipts (digest, envelope_json, created_at) VALUES (?, ?, ?)",
  ).run(digest, JSON.stringify(envelope), created_at);

  return { digest, envelope, created_at };
}

export function getReceiptByDigest(
  digest: string,
  options?: { db?: DatabaseSync },
): StoredReceipt | null {
  const db = options?.db ?? getReceiptDb();
  const row = db
    .prepare("SELECT digest, envelope_json, created_at FROM receipts WHERE digest = ?")
    .get(digest) as ReceiptRow | undefined;
  if (!row) {
    return null;
  }
  return {
    digest: row.digest,
    envelope: parseReceiptEnvelopeV1(JSON.parse(row.envelope_json) as unknown),
    created_at: row.created_at,
  };
}

export function listReceiptDigests(
  limit = 50,
  options?: { db?: DatabaseSync },
): string[] {
  const db = options?.db ?? getReceiptDb();
  const rows = db
    .prepare(
      "SELECT digest FROM receipts ORDER BY created_at DESC LIMIT ?",
    )
    .all(limit) as Array<{ digest: string }>;
  return rows.map((row) => row.digest);
}
