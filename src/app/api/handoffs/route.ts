import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("handoff_requests")
      .select("*, agents(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(100);

    if (error) throw new HttpError(500, error.message);

    const handoffs = (data || []).map((h) => ({
      ...h,
      agent: Array.isArray(h.agents) ? h.agents[0] || null : h.agents || null,
    }));

    return NextResponse.json({ handoffs });
  } catch (err) {
    return handleApiError(err);
  }
}
