CREATE TABLE "receipts" (
	"digest" text PRIMARY KEY NOT NULL,
	"envelope" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receipts_digest_format" CHECK ("receipts"."digest" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "receipts_envelope_digest" CHECK (
    jsonb_typeof("receipts"."envelope") = 'object'
    and ("receipts"."envelope"->>'receipt_hash') is not distinct from "receipts"."digest"
  )
);
--> statement-breakpoint
CREATE INDEX "receipts_created_at_idx" ON "receipts" USING btree ("created_at" DESC NULLS LAST,"digest");