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
    const language = req.nextUrl.searchParams.get("language") || "";
    const feedback = req.nextUrl.searchParams.get("feedback") || "";
    const from = req.nextUrl.searchParams.get("from") || "";
    const to = req.nextUrl.searchParams.get("to") || "";
    const search = req.nextUrl.searchParams.get("q")?.trim().toLowerCase() || "";
    const agentId = req.nextUrl.searchParams.get("agentId") || "";

    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    let query = db
      .from("conversations")
      .select("id, agent_id, channel, visitor_id, language, started_at, updated_at, agents(name)")
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false })
      .limit(150);

    if (language && ["en", "hi", "hinglish"].includes(language)) {
      query = query.eq("language", language);
    }
    if (agentId) query = query.eq("agent_id", agentId);
    if (from) query = query.gte("started_at", new Date(from).toISOString());
    if (to) query = query.lte("started_at", new Date(`${to}T23:59:59.999Z`).toISOString());

    const { data: convs, error } = await query;
    if (error) throw new HttpError(500, error.message);

    const enriched = await Promise.all(
      (convs || []).map(async (c) => {
        const [{ data: msgs }, { data: fbs }] = await Promise.all([
          db
            .from("messages")
            .select("role, content")
            .eq("conversation_id", c.id)
            .order("created_at", { ascending: true })
            .limit(30),
          db
            .from("feedback")
            .select("rating")
            .eq("conversation_id", c.id),
        ]);
        const firstUser = (msgs || []).find((m) => m.role === "user")?.content || "";
        const combinedText = (msgs || []).map((m) => m.content).join(" ").toLowerCase();
        const upCount = (fbs || []).filter((f) => f.rating === "up").length;
        const downCount = (fbs || []).filter((f) => f.rating === "down").length;
        const agent = Array.isArray(c.agents) ? c.agents[0] : c.agents;

        return {
          id: c.id,
          agent_id: c.agent_id,
          agent_name: agent?.name || "Agent",
          channel: c.channel,
          visitor_id: c.visitor_id,
          language: c.language,
          started_at: c.started_at,
          updated_at: c.updated_at,
          message_count: (msgs || []).length,
          preview: firstUser.slice(0, 140),
          up_count: upCount,
          down_count: downCount,
          _searchText: combinedText,
        };
      })
    );

    const filtered = enriched
      .filter((item) => {
        if (search && !item._searchText.includes(search) && !item.agent_name.toLowerCase().includes(search)) {
          return false;
        }
        if (feedback === "up" && item.up_count === 0) return false;
        if (feedback === "down" && item.down_count === 0) return false;
        return true;
      })
      .map(({ _searchText: _, ...rest }) => rest);

    return NextResponse.json({ conversations: filtered });
  } catch (err) {
    return handleApiError(err);
  }
}
