import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

const publishSchema = z.object({
  agentId: z.string().uuid(),
  publish: z.boolean(),
  title: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(400).optional(),
  category: z.string().trim().max(40).optional().default("General"),
  tags: z.array(z.string().trim().max(30)).max(8).optional().default([]),
});

export async function POST(req: NextRequest) {
  try {
    const body = publishSchema.parse(await req.json());
    const { agent, user } = await requireAgentAccess(req, body.agentId, "admin");
    const db = getSupabaseAdmin();

    if (!body.publish) {
      await db.from("marketplace_listings").delete().eq("agent_id", agent.id);
      await db.from("agents").update({ is_published: false }).eq("id", agent.id);
      return NextResponse.json({ ok: true, is_published: false });
    }

    // IMPORTANT: Never publish knowledge_sources, chunks, leads, or conversations!
    const { data: listing, error } = await db
      .from("marketplace_listings")
      .upsert(
        {
          agent_id: agent.id,
          workspace_id: agent.workspace_id,
          publisher_id: user.uid,
          title: body.title || agent.name,
          description: body.description ?? agent.description,
          category: body.category,
          tags: body.tags,
          avatar_type: agent.avatar_type,
          avatar_icon: agent.avatar_icon,
          avatar_color: agent.avatar_color,
          avatar_url: agent.avatar_url,
          system_prompt: agent.system_prompt,
          personality: agent.personality,
          starter_questions: agent.starter_questions,
          theme: agent.theme,
        },
        { onConflict: "agent_id" }
      )
      .select("*")
      .single();

    if (error) throw new HttpError(500, error.message);

    await db.from("agents").update({ is_published: true }).eq("id", agent.id);
    return NextResponse.json({ ok: true, is_published: true, listing });
  } catch (err) {
    return handleApiError(err);
  }
}
