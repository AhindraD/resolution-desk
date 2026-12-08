import { NextResponse } from "next/server";

import { readBoundedJson, RequestBodyTooLarge } from "@/lib/request-json";

import {
  ReceiptStoreError,
  listReceiptDigests,
  publishReceipt,
} from "@/lib/receipt-store";

export const runtime = "nodejs";

export async function GET() {
  try {
    const digests = await listReceiptDigests(50);
    return NextResponse.json({ ok: true, digests });
  } catch {
    return NextResponse.json(
      { ok: false, code: "RECEIPT_STORAGE_UNAVAILABLE" },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await readBoundedJson(request, 262_144);
  } catch (error) {
    if (error instanceof RequestBodyTooLarge) {
      return NextResponse.json({ ok: false, code: "REQUEST_TOO_LARGE" }, { status: 413 });
    }
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", error: "Request body must be JSON" },
      { status: 400 },
    );
  }

  try {
    const stored = await publishReceipt(body);
    return NextResponse.json(
      {
        ok: true,
        digest: stored.digest,
        created_at: stored.created_at,
        path: `/r/${stored.digest}`,
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof ReceiptStoreError) {
      return NextResponse.json(
        { ok: false, code: error.code, error: error.message },
        { status: error.code === "DIGEST_MISMATCH" ? 422 : 400 },
      );
    }
    return NextResponse.json(
      { ok: false, code: "RECEIPT_STORAGE_UNAVAILABLE", error: "Receipt storage is unavailable. Retry shortly." },
      { status: 503 },
    );
  }
}
