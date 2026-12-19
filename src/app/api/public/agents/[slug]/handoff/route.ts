import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendEmailNotification } from "@/lib/email";

const handoffSchema = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  reason: z.string().trim().max(300).optional().default("User requested a human agent"),
  visitorContact: z.string().trim().max(150).optional(),
  transcript: z
    .array(
      z.object({
        role: z.string().max(20),
        content: z.string().max(3000),
      })
    )
    .max(60)
    .optional()
    .default([]),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`handoff:${params.slug}:${ip}`, 10);
    if (!rl.allowed) throw new HttpError(429, "Too many handoff requests.");

    const body = handoffSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: agent } = await db
      .from("agents")
      .select("id, name, workspace_id, workspaces(owner_id)")
      .eq("slug", params.slug)
      .maybeSingle();

    if (!agent) throw new HttpError(404, "Agent not found.");

    // Fetch workspace owner's email
    const wsObj = Array.isArray(agent.workspaces)
      ? agent.workspaces[0]
      : agent.workspaces;
    let ownerEmail: string | null = null;
    if (wsObj?.owner_id) {
      const { data: owner } = await db
        .from("users")
        .select("email")
        .eq("id", wsObj.owner_id)
        .maybeSingle();
      ownerEmail = owner?.email || null;
    }

    const transcriptText = body.transcript
      .map((t) => `${t.role.toUpperCase()}: ${t.content}`)
      .join("\n\n");

    let emailSent = false;
    let emailNote: string | undefined;

    if (ownerEmail) {
      const mail = await sendEmailNotification({
        to: ownerEmail,
        subject: `[AgentForge Handoff] ${agent.name} needs human support`,
        text: `Reason: ${body.reason}\nContact: ${body.visitorContact || "Not provided"}\n\nTranscript:\n${transcriptText}`,
        html: `<h2>Human Handoff Request — ${agent.name}</h2>
          <p><strong>Reason:</strong> ${body.reason}</p>
          <p><strong>Visitor Contact:</strong> ${body.visitorContact || "Not provided"}</p>
          <h3>Transcript</h3>
          <pre style="background:#f8fafc;padding:12px;border-radius:8px;white-space:pre-wrap;">${transcriptText.replace(/</g, "&lt;")}</pre>`,
      });
      emailSent = mail.sent;
      emailNote = mail.reason;
    }

    const { data: saved, error } = await db
      .from("handoff_requests")
      .insert({
        agent_id: agent.id,
        workspace_id: agent.workspace_id,
        conversation_id: body.conversationId || null,
        reason: body.reason,
        visitor_contact: body.visitorContact || null,
        transcript: body.transcript,
        email_sent: emailSent,
        status: "open",
      })
      .select("id")
      .single();

    if (error) throw new HttpError(500, error.message);

    return NextResponse.json(
      { ok: true, id: saved.id, emailSent, note: emailNote },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
