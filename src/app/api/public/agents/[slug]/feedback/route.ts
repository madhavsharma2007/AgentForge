import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const feedbackSchema = z.object({
  messageId: z.string().uuid(),
  conversationId: z.string().uuid().nullable().optional(),
  rating: z.enum(["up", "down"]),
  comment: z.string().trim().max(500).optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`fb:${params.slug}:${ip}`, 40);
    if (!rl.allowed) {
      throw new HttpError(429, "Too many requests. Please slow down.");
    }

    const body = feedbackSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: agent } = await db
      .from("agents")
      .select("id, workspace_id")
      .eq("slug", params.slug)
      .maybeSingle();

    if (!agent) throw new HttpError(404, "Agent not found.");

    const { data: msg } = await db
      .from("messages")
      .select("id, conversation_id")
      .eq("id", body.messageId)
      .eq("agent_id", agent.id)
      .maybeSingle();

    if (!msg) throw new HttpError(404, "Message not found for this agent.");

    const { error } = await db.from("feedback").upsert(
      {
        message_id: msg.id,
        conversation_id: msg.conversation_id,
        agent_id: agent.id,
        workspace_id: agent.workspace_id,
        rating: body.rating,
        comment: body.comment || null,
      },
      { onConflict: "message_id" }
    );

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
