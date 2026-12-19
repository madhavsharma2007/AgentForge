import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import {
  extractTextFromBuffer,
  ingestKnowledgeSource,
  scrapeWebsiteText,
} from "@/lib/rag";
import type { SourceType } from "@/types";

export const dynamic = "force-dynamic";

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

const textOrUrlSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("text"),
    title: z.string().trim().min(2).max(120),
    content: z.string().trim().min(10).max(200_000),
  }),
  z.object({
    type: z.literal("faq"),
    title: z.string().trim().min(2).max(120),
    content: z.string().trim().min(10).max(50_000),
  }),
  z.object({
    type: z.literal("url"),
    title: z.string().trim().max(120).optional(),
    url: z.string().trim().url(),
  }),
]);

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await requireAgentAccess(req, params.id, "viewer");
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("knowledge_sources")
      .select(
        "id, agent_id, workspace_id, type, title, file_path, file_size, source_url, status, error_message, chunk_count, created_at, updated_at"
      )
      .eq("agent_id", params.id)
      .order("created_at", { ascending: false });

    if (error) throw new HttpError(500, error.message);
    return NextResponse.json({ sources: data || [] });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent, workspaceId } = await requireAgentAccess(req, params.id, "editor");
    const db = getSupabaseAdmin();
    const contentType = req.headers.get("content-type") || "";

    // File upload branch (PDF / DOCX / TXT)
    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      if (!file || !(file instanceof File)) {
        throw new HttpError(400, "No file uploaded.");
      }
      if (file.size > MAX_FILE_SIZE) {
        throw new HttpError(400, "File exceeds maximum size of 15 MB.");
      }

      const ext = file.name.split(".").pop()?.toLowerCase() || "";
      let fileType: "pdf" | "docx" | "txt";
      if (ext === "pdf") fileType = "pdf";
      else if (ext === "docx") fileType = "docx";
      else if (ext === "txt" || ext === "md") fileType = "txt";
      else {
        throw new HttpError(
          400,
          "Unsupported file type. Upload a PDF, DOCX, or TXT file."
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${agent.id}/${Date.now()}_${safeName}`;

      // Best-effort upload to Supabase Storage bucket 'knowledge-files'
      const { error: storageErr } = await db.storage
        .from("knowledge-files")
        .upload(storagePath, buffer, {
          contentType: file.type || "application/octet-stream",
          upsert: false,
        });

      const { data: source, error: insErr } = await db
        .from("knowledge_sources")
        .insert({
          agent_id: agent.id,
          workspace_id: workspaceId,
          type: fileType as SourceType,
          title: file.name,
          file_path: storageErr ? null : storagePath,
          file_size: file.size,
          status: "processing",
        })
        .select("*")
        .single();

      if (insErr || !source) {
        throw new HttpError(500, insErr?.message || "Failed to create source record.");
      }

      try {
        const segments = await extractTextFromBuffer(buffer, fileType);
        const rawCombined = segments.map((s) => s.content).join("\n\n").slice(0, 200_000);
        await db
          .from("knowledge_sources")
          .update({ raw_content: rawCombined })
          .eq("id", source.id);

        await ingestKnowledgeSource({
          sourceId: source.id,
          agentId: agent.id,
          workspaceId,
          title: source.title,
          type: fileType,
          segments,
        });
      } catch (err) {
        if ((err as { name?: string })?.name === "ConfigError") {
          throw err;
        }
        const { data: failedRow } = await db
          .from("knowledge_sources")
          .select("*")
          .eq("id", source.id)
          .single();
        return NextResponse.json({ source: failedRow }, { status: 201 });
      }

      const { data: updated } = await db
        .from("knowledge_sources")
        .select("*")
        .eq("id", source.id)
        .single();

      return NextResponse.json({ source: updated }, { status: 201 });
    }

    // JSON branch (pasted text / FAQ / website URL)
    const body = textOrUrlSchema.parse(await req.json());

    if (body.type === "url") {
      const { data: source, error: insErr } = await db
        .from("knowledge_sources")
        .insert({
          agent_id: agent.id,
          workspace_id: workspaceId,
          type: "url",
          title: body.title?.trim() || body.url,
          source_url: body.url,
          status: "processing",
        })
        .select("*")
        .single();

      if (insErr || !source) {
        throw new HttpError(500, insErr?.message || "Failed to create URL source.");
      }

      try {
        const scraped = await scrapeWebsiteText(body.url);
        const rawText = scraped.segments.map((s) => s.content).join("\n\n");
        await db
          .from("knowledge_sources")
          .update({
            title: body.title?.trim() || scraped.title,
            raw_content: rawText.slice(0, 200_000),
          })
          .eq("id", source.id);

        await ingestKnowledgeSource({
          sourceId: source.id,
          agentId: agent.id,
          workspaceId,
          title: body.title?.trim() || scraped.title,
          type: "url",
          segments: scraped.segments,
        });
      } catch (err) {
        await db
          .from("knowledge_sources")
          .update({
            status: "failed",
            error_message:
              err instanceof Error ? err.message : "Failed to scrape website.",
          })
          .eq("id", source.id);
        if ((err as { name?: string })?.name === "ConfigError") {
          throw err;
        }
      }

      const { data: updated } = await db
        .from("knowledge_sources")
        .select("*")
        .eq("id", source.id)
        .single();
      return NextResponse.json({ source: updated }, { status: 201 });
    }

    // Pasted text or FAQ
    const { data: source, error: insErr } = await db
      .from("knowledge_sources")
      .insert({
        agent_id: agent.id,
        workspace_id: workspaceId,
        type: body.type,
        title: body.title,
        raw_content: body.content,
        status: "processing",
      })
      .select("*")
      .single();

    if (insErr || !source) {
      throw new HttpError(500, insErr?.message || "Failed to create text source.");
    }

    await ingestKnowledgeSource({
      sourceId: source.id,
      agentId: agent.id,
      workspaceId,
      title: body.title,
      type: body.type,
      segments: [{ content: body.content, pageNumber: null }],
    });

    const { data: updated } = await db
      .from("knowledge_sources")
      .select("*")
      .eq("id", source.id)
      .single();

    return NextResponse.json({ source: updated }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
