import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const leadSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().max(40).optional(),
  customFields: z.record(z.string().max(400)).optional().default({}),
  channel: z.enum(["public", "widget", "playground"]).optional().default("public"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`lead:${params.slug}:${ip}`, 15);
    if (!rl.allowed) throw new HttpError(429, "Too many submissions. Try later.");

    const body = leadSchema.parse(await req.json());
    if (!body.name && !body.email && !body.phone && Object.keys(body.customFields).length === 0) {
      throw new HttpError(400, "Please provide at least one contact field.");
    }

    const db = getSupabaseAdmin();
    const { data: agent } = await db
      .from("agents")
      .select("id, workspace_id")
      .eq("slug", params.slug)
      .maybeSingle();

    if (!agent) throw new HttpError(404, "Agent not found.");

    const { data: lead, error } = await db
      .from("leads")
      .insert({
        agent_id: agent.id,
        workspace_id: agent.workspace_id,
        conversation_id: body.conversationId || null,
        name: body.name || null,
        email: body.email || null,
        phone: body.phone || null,
        custom_fields: body.customFields,
        source_channel: body.channel,
      })
      .select("id")
      .single();

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
