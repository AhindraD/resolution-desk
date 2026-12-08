import { VERIFIER_VERSION } from "@resolution-desk/verifier";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json({
    ok: true,
    service: "resolution-desk",
    verifier_version: VERIFIER_VERSION,
  });
}
