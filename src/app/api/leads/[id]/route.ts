import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const wsId = req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "editor");
    const db = getSupabaseAdmin();
    const { error } = await db
      .from("leads")
      .delete()
      .eq("id", params.id)
      .eq("workspace_id", workspaceId);
    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
