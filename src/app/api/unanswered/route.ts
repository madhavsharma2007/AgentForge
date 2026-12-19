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
    const status = req.nextUrl.searchParams.get("status");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    let query = db
      .from("unanswered_questions")
      .select("*, agents(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(200);

    if (status && ["open", "resolved", "ignored"].includes(status)) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) throw new HttpError(500, error.message);

    const questions = (data || []).map((q) => ({
      ...q,
      agent: Array.isArray(q.agents) ? q.agents[0] || null : q.agents || null,
    }));

    return NextResponse.json({ questions });
  } catch (err) {
    return handleApiError(err);
  }
}
