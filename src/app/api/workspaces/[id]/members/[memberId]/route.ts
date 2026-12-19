import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

const updateSchema = z.object({
  role: z.enum(["admin", "editor", "viewer"]),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string; memberId: string } }
) {
  try {
    const { workspaceId } = await requireWorkspaceAccess(req, params.id, "admin");
    const body = updateSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: target } = await db
      .from("workspace_members")
      .select("role")
      .eq("id", params.memberId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!target) throw new HttpError(404, "Member not found");
    if (target.role === "owner") {
      throw new HttpError(403, "Cannot change the role of the workspace owner.");
    }

    const { data: updated, error } = await db
      .from("workspace_members")
      .update({ role: body.role })
      .eq("id", params.memberId)
      .eq("workspace_id", workspaceId)
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ member: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string; memberId: string } }
) {
  try {
    const { workspaceId } = await requireWorkspaceAccess(req, params.id, "admin");
    const db = getSupabaseAdmin();

    const { data: target } = await db
      .from("workspace_members")
      .select("role")
      .eq("id", params.memberId)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!target) throw new HttpError(404, "Member not found");
    if (target.role === "owner") {
      throw new HttpError(403, "Cannot remove the workspace owner.");
    }

    const { error } = await db
      .from("workspace_members")
      .delete()
      .eq("id", params.memberId)
      .eq("workspace_id", workspaceId);
    if (error) throw new HttpError(500, error.message);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
