import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; versionId: string } }
) {
  try {
    const { user } = await requireAgentAccess(req, params.id, "editor");
    const db = getSupabaseAdmin();

    const { data: version, error: vErr } = await db
      .from("agent_prompt_versions")
      .select("*")
      .eq("id", params.versionId)
      .eq("agent_id", params.id)
      .maybeSingle();

    if (vErr) throw new HttpError(500, vErr.message);
    if (!version) throw new HttpError(404, "Prompt version not found.");

    const { data: updated, error: uErr } = await db
      .from("agents")
      .update({ system_prompt: version.system_prompt })
      .eq("id", params.id)
      .select("*")
      .single();

    if (uErr || !updated) throw new HttpError(500, uErr?.message || "Rollback failed");

    const { data: latest } = await db
      .from("agent_prompt_versions")
      .select("version_number")
      .eq("agent_id", params.id)
      .order("version_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextVer = (latest?.version_number || 0) + 1;
    await db.from("agent_prompt_versions").insert({
      agent_id: params.id,
      version_number: nextVer,
      system_prompt: version.system_prompt,
      note: `Rolled back to v${version.version_number}`,
      created_by: user.uid,
    });

    const { telegram_bot_token_enc: _, telegram_webhook_secret: __, ...safe } = updated;
    return NextResponse.json({ agent: safe });
  } catch (err) {
    return handleApiError(err);
  }
}
