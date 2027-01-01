import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth, ensureDefaultWorkspace } from "@/lib/auth-server";
import { formatSupabaseError, getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(80),
});

export async function GET(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    await ensureDefaultWorkspace(user);
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("workspace_members")
      .select("role, workspaces(id, name, owner_id, created_at, updated_at)")
      .eq("user_id", user.uid)
      .eq("status", "active")
      .order("created_at", { ascending: true });

    if (error) {
      throw new HttpError(
        500,
        formatSupabaseError(error, "Failed to load workspaces.")
      );
    }

    const workspaces = (data || [])
      .filter((row) => row.workspaces)
      .map((row) => {
        const ws = Array.isArray(row.workspaces) ? row.workspaces[0] : row.workspaces;
        return { ...ws, role: row.role };
      });

    return NextResponse.json({ workspaces });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth(req);
    const body = createWorkspaceSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: ws, error } = await db
      .from("workspaces")
      .insert({ name: body.name, owner_id: user.uid })
      .select("*")
      .single();

    if (error || !ws) {
      throw new HttpError(
        500,
        formatSupabaseError(error, "Failed to create workspace")
      );
    }

    await db.from("workspace_members").insert({
      workspace_id: ws.id,
      user_id: user.uid,
      email: user.email,
      role: "owner",
      status: "active",
    });

    return NextResponse.json({ workspace: { ...ws, role: "owner" } }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
