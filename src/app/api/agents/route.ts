import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { formatSupabaseError, getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import {
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_GUARDRAILS,
  DEFAULT_LEAD_CONFIG,
  DEFAULT_THEME,
  uniqueSlug,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

const createAgentSchema = z.object({
  workspace_id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).optional().default(""),
  system_prompt: z.string().trim().min(10).max(12000),
  personality: z
    .enum(["friendly", "professional", "funny", "strict"])
    .optional()
    .default("friendly"),
  status: z.enum(["active", "draft", "paused"]).optional().default("active"),
  avatar_type: z.enum(["icon", "image"]).optional().default("icon"),
  avatar_icon: z.string().trim().max(50).optional().default("Bot"),
  avatar_color: z.string().trim().max(20).optional().default("#6366f1"),
  avatar_url: z.string().url().nullable().optional().default(null),
  starter_questions: z.array(z.string().trim().min(1).max(200)).max(8).optional().default([]),
  theme: z.record(z.unknown()).optional(),
});

export async function GET(req: NextRequest) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const { data: agents, error } = await db
      .from("agents")
      .select(
        "id, workspace_id, slug, name, description, system_prompt, personality, status, avatar_type, avatar_icon, avatar_color, avatar_url, starter_questions, theme, business_hours, offline_message, lead_config, guardrails, rate_limit_per_min, telegram_bot_username, is_published, created_by, created_at, updated_at"
      )
      .eq("workspace_id", workspaceId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw new HttpError(500, formatSupabaseError(error, "Failed to list agents."));
    }

    const enriched = await Promise.all(
      (agents || []).map(async (agent) => {
        const [{ count: knowledgeCount }, { count: conversationCount }] =
          await Promise.all([
            db
              .from("knowledge_sources")
              .select("id", { count: "exact", head: true })
              .eq("agent_id", agent.id),
            db
              .from("conversations")
              .select("id", { count: "exact", head: true })
              .eq("agent_id", agent.id),
          ]);
        return {
          ...agent,
          telegram_connected: Boolean(agent.telegram_bot_username),
          knowledge_count: knowledgeCount || 0,
          conversation_count: conversationCount || 0,
        };
      })
    );

    return NextResponse.json({ agents: enriched, workspaceId });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const raw = await req.json();
    const parsed = createAgentSchema.parse(raw);
    const wsId =
      parsed.workspace_id ||
      req.headers.get("x-workspace-id") ||
      null;
    const { user, workspaceId } = await requireWorkspaceAccess(req, wsId, "editor");
    const db = getSupabaseAdmin();

    const slug = uniqueSlug(parsed.name);
    const theme = { ...DEFAULT_THEME, ...(parsed.theme || {}) };

    const { data: agent, error } = await db
      .from("agents")
      .insert({
        workspace_id: workspaceId,
        slug,
        name: parsed.name,
        description: parsed.description,
        system_prompt: parsed.system_prompt,
        personality: parsed.personality,
        status: parsed.status,
        avatar_type: parsed.avatar_type,
        avatar_icon: parsed.avatar_icon,
        avatar_color: parsed.avatar_color,
        avatar_url: parsed.avatar_url,
        starter_questions: parsed.starter_questions,
        theme,
        business_hours: DEFAULT_BUSINESS_HOURS,
        lead_config: DEFAULT_LEAD_CONFIG,
        guardrails: DEFAULT_GUARDRAILS,
        created_by: user.uid,
      })
      .select("*")
      .single();

    if (error || !agent) {
      throw new HttpError(
        500,
        formatSupabaseError(error, "Failed to create agent")
      );
    }

    // Create initial prompt version (v1)
    await db.from("agent_prompt_versions").insert({
      agent_id: agent.id,
      version_number: 1,
      system_prompt: parsed.system_prompt,
      note: "Initial prompt",
      created_by: user.uid,
    });

    const { telegram_bot_token_enc: _, telegram_webhook_secret: __, ...safeAgent } = agent;
    return NextResponse.json(
      { agent: { ...safeAgent, telegram_connected: false } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
