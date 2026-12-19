import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: { conversationId: string } }
) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const { data: conv } = await db
      .from("conversations")
      .select("*, agents(name)")
      .eq("id", params.conversationId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!conv) throw new HttpError(404, "Conversation not found.");

    const [{ data: messages }, { data: feedback }] = await Promise.all([
      db
        .from("messages")
        .select("*")
        .eq("conversation_id", conv.id)
        .order("created_at", { ascending: true }),
      db
        .from("feedback")
        .select("*")
        .eq("conversation_id", conv.id),
    ]);

    const fbMap = new Map<string, { rating: string; comment: string | null }>();
    for (const f of feedback || []) {
      fbMap.set(f.message_id, { rating: f.rating, comment: f.comment });
    }

    return NextResponse.json({
      conversation: conv,
      messages: (messages || []).map((m) => ({
        ...m,
        feedback: fbMap.get(m.id) || null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
