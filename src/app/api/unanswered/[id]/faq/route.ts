import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { ingestKnowledgeSource } from "@/lib/rag";

const faqSchema = z.object({
  answer: z.string().trim().min(5).max(10000),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const wsId = req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "editor");
    const body = faqSchema.parse(await req.json());
    const db = getSupabaseAdmin();

    const { data: uq } = await db
      .from("unanswered_questions")
      .select("*")
      .eq("id", params.id)
      .eq("workspace_id", workspaceId)
      .maybeSingle();

    if (!uq) throw new HttpError(404, "Unanswered question not found.");

    const title = `FAQ: ${uq.question.slice(0, 80)}`;
    const combined = `Question: ${uq.question}\nAnswer: ${body.answer}`;

    const { data: source, error: srcErr } = await db
      .from("knowledge_sources")
      .insert({
        agent_id: uq.agent_id,
        workspace_id: workspaceId,
        type: "faq",
        title,
        raw_content: combined,
        status: "processing",
      })
      .select("*")
      .single();

    if (srcErr || !source) throw new HttpError(500, srcErr?.message || "Failed to create FAQ");

    await ingestKnowledgeSource({
      sourceId: source.id,
      agentId: uq.agent_id,
      workspaceId,
      title,
      type: "faq",
      segments: [{ content: combined, pageNumber: null }],
    });

    await db
      .from("unanswered_questions")
      .update({
        status: "resolved",
        faq_source_id: source.id,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", uq.id);

    return NextResponse.json({ ok: true, sourceId: source.id }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
