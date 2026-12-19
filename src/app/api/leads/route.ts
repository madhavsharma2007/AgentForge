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
    const agentId = req.nextUrl.searchParams.get("agentId");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    let query = db
      .from("leads")
      .select("*, agents(name, slug)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(200);

    if (agentId) query = query.eq("agent_id", agentId);

    const { data, error } = await query;
    if (error) throw new HttpError(500, error.message);

    const leads = (data || []).map((l) => ({
      ...l,
      agent: Array.isArray(l.agents) ? l.agents[0] || null : l.agents || null,
    }));

    return NextResponse.json({ leads });
  } catch (err) {
    return handleApiError(err);
  }
}
