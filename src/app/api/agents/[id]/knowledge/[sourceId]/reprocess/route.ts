import { NextRequest, NextResponse } from "next/server";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { ingestKnowledgeSource, scrapeWebsiteText } from "@/lib/rag";
import type { SourceType } from "@/types";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; sourceId: string } }
) {
  try {
    const { agent, workspaceId } = await requireAgentAccess(req, params.id, "editor");
    const db = getSupabaseAdmin();

    const { data: source } = await db
      .from("knowledge_sources")
      .select("*")
      .eq("id", params.sourceId)
      .eq("agent_id", params.id)
      .maybeSingle();

    if (!source) throw new HttpError(404, "Knowledge source not found.");

    await db
      .from("knowledge_sources")
      .update({ status: "processing", error_message: null })
      .eq("id", source.id);

    let text = source.raw_content as string | null;
    if (source.type === "url" && source.source_url) {
      const scraped = await scrapeWebsiteText(source.source_url);
      text = scraped.segments.map((s) => s.content).join("\n\n");
      await db
        .from("knowledge_sources")
        .update({ raw_content: text.slice(0, 200_000) })
        .eq("id", source.id);
    }

    if (!text) {
      throw new HttpError(400, "No cached content to reprocess. Please re-upload this file.");
    }

    await ingestKnowledgeSource({
      sourceId: source.id,
      agentId: agent.id,
      workspaceId,
      title: source.title,
      type: source.type as SourceType,
      segments: [{ content: text, pageNumber: source.type === "pdf" ? 1 : null }],
    });

    const { data: updated } = await db
      .from("knowledge_sources")
      .select("*")
      .eq("id", source.id)
      .single();

    return NextResponse.json({ source: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
