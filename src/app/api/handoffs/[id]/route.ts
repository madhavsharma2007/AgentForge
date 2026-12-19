import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

const patchSchema = z.object({
  status: z.enum(["open", "resolved"]),
  notes: z.string().max(500).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const wsId = req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "editor");
    const body = patchSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("handoff_requests")
      .update({
        status: body.status,
        notes: body.notes ?? null,
        resolved_at: body.status === "resolved" ? new Date().toISOString() : null,
      })
      .eq("id", params.id)
      .eq("workspace_id", workspaceId)
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ handoff: data });
  } catch (err) {
    return handleApiError(err);
  }
}
