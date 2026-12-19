import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await requireAgentAccess(req, params.id, "viewer");
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("agent_prompt_versions")
      .select("*")
      .eq("agent_id", params.id)
      .order("version_number", { ascending: false });

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ versions: data || [] });
  } catch (err) {
    return handleApiError(err);
  }
}
