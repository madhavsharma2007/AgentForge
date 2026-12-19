import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { workspaceId, role } = await requireWorkspaceAccess(req, params.id, "viewer");
    const db = getSupabaseAdmin();

    const { data: ws, error } = await db
      .from("workspaces")
      .select("*")
      .eq("id", workspaceId)
      .single();
    if (error || !ws) throw new HttpError(404, "Workspace not found");

    const { data: members } = await db
      .from("workspace_members")
      .select("id, workspace_id, user_id, email, role, status, invited_at, created_at, users(name, avatar_url)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: true });

    const formatted = (members || []).map((m) => ({
      id: m.id,
      workspace_id: m.workspace_id,
      user_id: m.user_id,
      email: m.email,
      role: m.role,
      status: m.status,
      invited_at: m.invited_at,
      created_at: m.created_at,
      user: Array.isArray(m.users) ? m.users[0] || null : m.users || null,
    }));

    return NextResponse.json({ workspace: { ...ws, role }, members: formatted });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { workspaceId } = await requireWorkspaceAccess(req, params.id, "admin");
    const body = updateSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: ws, error } = await db
      .from("workspaces")
      .update({ name: body.name })
      .eq("id", workspaceId)
      .select("*")
      .single();
    if (error) throw new HttpError(500, error.message);

    return NextResponse.json({ workspace: ws });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { workspaceId } = await requireWorkspaceAccess(req, params.id, "owner");
    const db = getSupabaseAdmin();
    const { error } = await db.from("workspaces").delete().eq("id", workspaceId);
    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
