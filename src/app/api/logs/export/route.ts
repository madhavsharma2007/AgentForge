import { NextRequest } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const { data: convs, error } = await db
      .from("conversations")
      .select("id, channel, language, started_at, agents(name)")
      .eq("workspace_id", workspaceId)
      .order("started_at", { ascending: false })
      .limit(200);

    if (error) throw new HttpError(500, error.message);

    const convIds = (convs || []).map((c) => c.id);
    const convMeta = new Map(
      (convs || []).map((c) => {
        const ag = Array.isArray(c.agents) ? c.agents[0] : c.agents;
        return [c.id, { agent: ag?.name || "", channel: c.channel }];
      })
    );

    const { data: msgs } =
      convIds.length > 0
        ? await db
            .from("messages")
            .select("conversation_id, role, content, language, response_time_ms, created_at")
            .in("conversation_id", convIds)
            .order("created_at", { ascending: true })
        : { data: [] };

    const headers = [
      "Conversation ID",
      "Agent",
      "Channel",
      "Role",
      "Language",
      "Message",
      "Response Time (ms)",
      "Timestamp",
    ];
    const rows = (msgs || []).map((m) => {
      const meta = convMeta.get(m.conversation_id);
      return [
        m.conversation_id,
        meta?.agent || "",
        meta?.channel || "",
        m.role,
        m.language,
        m.content,
        m.response_time_ms ?? "",
        m.created_at,
      ];
    });

    return new Response(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="agentforge-chat-logs.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
