import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { uniqueSlug } from "@/lib/utils";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent, user } = await requireAgentAccess(req, params.id, "editor");
    const db = getSupabaseAdmin();

    const copyName = `${agent.name} (Copy)`.slice(0, 80);
    const { data: created, error } = await db
      .from("agents")
      .insert({
        workspace_id: agent.workspace_id,
        slug: uniqueSlug(copyName),
        name: copyName,
        description: agent.description,
        system_prompt: agent.system_prompt,
        personality: agent.personality,
        status: "draft",
        avatar_type: agent.avatar_type,
        avatar_icon: agent.avatar_icon,
        avatar_color: agent.avatar_color,
        avatar_url: agent.avatar_url,
        starter_questions: agent.starter_questions,
        theme: agent.theme,
        business_hours: agent.business_hours,
        offline_message: agent.offline_message,
        lead_config: agent.lead_config,
        guardrails: agent.guardrails,
        rate_limit_per_min: agent.rate_limit_per_min,
        is_published: false,
        created_by: user.uid,
      })
      .select("*")
      .single();

    if (error || !created) throw new HttpError(500, error?.message || "Duplicate failed");

    await db.from("agent_prompt_versions").insert({
      agent_id: created.id,
      version_number: 1,
      system_prompt: created.system_prompt,
      note: `Duplicated from ${agent.name}`,
      created_by: user.uid,
    });

    const { telegram_bot_token_enc: _, telegram_webhook_secret: __, ...safe } = created;
    return NextResponse.json({ agent: { ...safe, telegram_connected: false } }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
