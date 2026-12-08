import { NextResponse } from "next/server";

import { DEMO_RECEIPT_ID, buildDemoEnvelope } from "@/lib/demo-receipt";
import { getReceiptByDigest, publishReceipt } from "@/lib/receipt-store";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params;

  if (id === DEMO_RECEIPT_ID) {
    const envelope = buildDemoEnvelope("MATCH");
    // Ensure the golden digest is also present for share-by-hash demos.
    await publishReceipt(envelope);
    return NextResponse.json({
      ok: true,
      id: DEMO_RECEIPT_ID,
      digest: envelope.receipt_hash,
      staged: false,
      envelope,
    });
  }

  if (id === "demo-mismatch") {
    const envelope = buildDemoEnvelope("MISMATCH");
    return NextResponse.json({
      ok: true,
      id: "demo-mismatch",
      digest: envelope.receipt_hash,
      staged: true,
      label: "Staged contradiction: evidence YES, settlement NO",
      envelope,
    });
  }

  const stored = getReceiptByDigest(id);
  if (!stored) {
    return NextResponse.json(
      { ok: false, code: "NOT_FOUND", error: "Receipt not found" },
      { status: 404 },
    );
  }

  return NextResponse.json({
    ok: true,
    id: stored.digest,
    digest: stored.digest,
    created_at: stored.created_at,
    envelope: stored.envelope,
  });
}
