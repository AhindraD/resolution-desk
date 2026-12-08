import { NextResponse } from "next/server";

import { readRpcConfig } from "@/lib/rpc-config";

export const runtime = "nodejs";

export function GET() {
  const config = readRpcConfig();

  if (!config.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: config.code,
        error: config.error,
      },
      { status: 503 },
    );
  }

  return NextResponse.json({
    ok: true,
    cluster: config.cluster,
    message:
      "RPC configuration present. Evidence evaluation lands in a later checkpoint.",
  });
}
