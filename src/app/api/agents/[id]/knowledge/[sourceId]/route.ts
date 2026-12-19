import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; sourceId: string } }
) {
  try {
    await requireAgentAccess(req, params.id, "editor");
    const db = getSupabaseAdmin();

    const { data: source } = await db
      .from("knowledge_sources")
      .select("id, file_path")
      .eq("id", params.sourceId)
      .eq("agent_id", params.id)
      .maybeSingle();

    if (!source) throw new HttpError(404, "Knowledge source not found.");

    if (source.file_path) {
      await db.storage.from("knowledge-files").remove([source.file_path]);
    }

    await db.from("chunks").delete().eq("source_id", source.id);
    const { error } = await db
      .from("knowledge_sources")
      .delete()
      .eq("id", source.id);
    if (error) throw new HttpError(500, error.message);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
