import { NextResponse } from "next/server";
import { getServerServiceStatus } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const status = getServerServiceStatus();
  return NextResponse.json({
    ok: true,
    services: status,
  });
}
