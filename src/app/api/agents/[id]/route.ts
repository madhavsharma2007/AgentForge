import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

const updateAgentSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).optional(),
  system_prompt: z.string().trim().min(10).max(12000).optional(),
  prompt_note: z.string().trim().max(200).optional(),
  personality: z.enum(["friendly", "professional", "funny", "strict"]).optional(),
  status: z.enum(["active", "draft", "paused"]).optional(),
  avatar_type: z.enum(["icon", "image"]).optional(),
  avatar_icon: z.string().trim().max(50).optional(),
  avatar_color: z.string().trim().max(20).optional(),
  avatar_url: z.string().nullable().optional(),
  starter_questions: z.array(z.string().trim().min(1).max(200)).max(8).optional(),
  theme: z
    .object({
      primaryColor: z.string(),
      backgroundColor: z.string(),
      userBubbleColor: z.string(),
      botBubbleColor: z.string(),
      textColor: z.string(),
      welcomeMessage: z.string().max(400),
      bubblePosition: z.enum(["bottom-right", "bottom-left"]),
      launcherLabel: z.string().max(60),
      allowedDomains: z.array(z.string().max(120)).max(50),
    })
    .optional(),
  business_hours: z
    .object({
      enabled: z.boolean(),
      timezone: z.string(),
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
      days: z.array(z.number().int().min(0).max(6)),
    })
    .optional(),
  offline_message: z.string().max(600).optional(),
  lead_config: z
    .object({
      enabled: z.boolean(),
      promptAfterMessages: z.number().int().min(0).max(20),
      fields: z.array(
        z.object({
          key: z.string().min(1).max(40),
          label: z.string().min(1).max(60),
          type: z.enum(["text", "email", "tel", "textarea"]),
          required: z.boolean(),
        })
      ),
    })
    .optional(),
  guardrails: z
    .object({
      allowedTopics: z.array(z.string().max(80)).max(30),
      blockedWords: z.array(z.string().max(60)).max(100),
      refusalMessage: z.string().max(500),
      promptInjectionProtection: z.boolean(),
      neverRevealSystemPrompt: z.boolean(),
    })
    .optional(),
  rate_limit_per_min: z.number().int().min(1).max(200).optional(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent, role } = await requireAgentAccess(req, params.id, "viewer");
    const { telegram_bot_token_enc, telegram_webhook_secret: _, ...safeAgent } = agent;
    return NextResponse.json({
      agent: {
        ...safeAgent,
        telegram_connected: Boolean(telegram_bot_token_enc),
      },
      role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent, user } = await requireAgentAccess(req, params.id, "editor");
    const body = updateAgentSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { prompt_note, ...fields } = body;

    if (Object.keys(fields).length === 0) {
      throw new HttpError(400, "No fields provided to update.");
    }

    const { data: updated, error } = await db
      .from("agents")
      .update(fields)
      .eq("id", params.id)
      .select("*")
      .single();

    if (error || !updated) throw new HttpError(500, error?.message || "Update failed");

    // Save a new prompt version if system_prompt changed
    if (
      typeof fields.system_prompt === "string" &&
      fields.system_prompt !== agent.system_prompt
    ) {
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
        system_prompt: fields.system_prompt,
        note: prompt_note || `Updated to v${nextVer}`,
        created_by: user.uid,
      });
    }

    const { telegram_bot_token_enc, telegram_webhook_secret: _, ...safeAgent } = updated;
    return NextResponse.json({
      agent: {
        ...safeAgent,
        telegram_connected: Boolean(telegram_bot_token_enc),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await requireAgentAccess(req, params.id, "admin");
    const db = getSupabaseAdmin();
    const { error } = await db.from("agents").delete().eq("id", params.id);
    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
