import { NextRequest, NextResponse } from "next/server";
import { getServerServiceStatus } from "@/lib/config";
import { checkSupabaseHealth } from "@/lib/supabase-admin";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const status = getServerServiceStatus();
  const deep = req.nextUrl.searchParams.get("deep") === "1";

  if (!deep) {
    return NextResponse.json({
      ok: true,
      services: status,
    });
  }

  const supabase = status.supabase
    ? await checkSupabaseHealth()
    : {
        reachable: false,
        schemaReady: false,
        errorCode: "MISSING_CONFIG",
        hint: "Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in environment variables.",
      };

  return NextResponse.json({
    ok: supabase.reachable && supabase.schemaReady,
    services: status,
    checks: { supabase },
  });
}
