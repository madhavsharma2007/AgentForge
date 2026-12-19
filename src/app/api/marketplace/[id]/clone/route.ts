import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import {
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_GUARDRAILS,
  DEFAULT_LEAD_CONFIG,
  DEFAULT_THEME,
  uniqueSlug,
} from "@/lib/utils";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const wsId = req.headers.get("x-workspace-id") || null;
    const { user, workspaceId } = await requireWorkspaceAccess(req, wsId, "editor");
    const db = getSupabaseAdmin();

    const { data: listing } = await db
      .from("marketplace_listings")
      .select("*")
      .eq("id", params.id)
      .maybeSingle();

    if (!listing) throw new HttpError(404, "Marketplace listing not found.");

    const { data: created, error } = await db
      .from("agents")
      .insert({
        workspace_id: workspaceId,
        slug: uniqueSlug(listing.title),
        name: listing.title,
        description: listing.description,
        system_prompt: listing.system_prompt,
        personality: listing.personality,
        status: "draft",
        avatar_type: listing.avatar_type,
        avatar_icon: listing.avatar_icon,
        avatar_color: listing.avatar_color,
        avatar_url: listing.avatar_url,
        starter_questions: listing.starter_questions,
        theme: { ...DEFAULT_THEME, ...(listing.theme || {}) },
        business_hours: DEFAULT_BUSINESS_HOURS,
        lead_config: DEFAULT_LEAD_CONFIG,
        guardrails: DEFAULT_GUARDRAILS,
        is_published: false,
        created_by: user.uid,
      })
      .select("*")
      .single();

    if (error || !created) throw new HttpError(500, error?.message || "Clone failed");

    await db.from("agent_prompt_versions").insert({
      agent_id: created.id,
      version_number: 1,
      system_prompt: created.system_prompt,
      note: `Cloned from Marketplace: ${listing.title}`,
      created_by: user.uid,
    });

    await db
      .from("marketplace_listings")
      .update({ clone_count: (listing.clone_count || 0) + 1 })
      .eq("id", listing.id);

    const { telegram_bot_token_enc: _, telegram_webhook_secret: __, ...safe } = created;
    return NextResponse.json({ agent: safe }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
