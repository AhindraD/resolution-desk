import { sql } from "drizzle-orm";
import { check, index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

import type { ReceiptEnvelopeV1 } from "@resolution-desk/verifier";

export const receipts = pgTable("receipts", {
  digest: text("digest").primaryKey(),
  envelope: jsonb("envelope").$type<ReceiptEnvelopeV1>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  check("receipts_digest_format", sql`${table.digest} ~ '^[0-9a-f]{64}$'`),
  check("receipts_envelope_digest", sql`
    jsonb_typeof(${table.envelope}) = 'object'
    and (${table.envelope}->>'receipt_hash') is not distinct from ${table.digest}
  `),
  index("receipts_created_at_idx").on(table.createdAt.desc(), table.digest),
]);
