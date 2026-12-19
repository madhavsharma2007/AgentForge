import * as cheerio from "cheerio";
import mammoth from "mammoth";
import { embedBatch, embedText } from "./gemini";
import { getSupabaseAdmin } from "./supabase-admin";
import { isValidExternalUrl } from "./utils";
import type { Citation, SourceType } from "@/types";

export interface TextSegment {
  content: string;
  pageNumber: number | null;
}

export interface ChunkRecord {
  content: string;
  pageNumber: number | null;
  chunkIndex: number;
}

const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 120;

export function chunkSegments(segments: TextSegment[]): ChunkRecord[] {
  const chunks: ChunkRecord[] = [];
  let idx = 0;

  for (const seg of segments) {
    const cleaned = seg.content.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").trim();
    if (!cleaned) continue;

    if (cleaned.length <= CHUNK_SIZE) {
      chunks.push({
        content: cleaned,
        pageNumber: seg.pageNumber,
        chunkIndex: idx++,
      });
      continue;
    }

    let start = 0;
    while (start < cleaned.length) {
      let end = Math.min(start + CHUNK_SIZE, cleaned.length);
      if (end < cleaned.length) {
        const lastPeriod = cleaned.lastIndexOf(". ", end);
        const lastNewline = cleaned.lastIndexOf("\n", end);
        const breakAt = Math.max(lastPeriod, lastNewline);
        if (breakAt > start + CHUNK_SIZE * 0.5) {
          end = breakAt + 1;
        }
      }
      const slice = cleaned.slice(start, end).trim();
      if (slice.length >= 20) {
        chunks.push({
          content: slice,
          pageNumber: seg.pageNumber,
          chunkIndex: idx++,
        });
      }
      if (end >= cleaned.length) break;
      start = Math.max(end - CHUNK_OVERLAP, start + 1);
    }
  }

  return chunks;
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  type: "pdf" | "docx" | "txt"
): Promise<TextSegment[]> {
  if (type === "txt") {
    return [{ content: buffer.toString("utf8"), pageNumber: null }];
  }

  if (type === "docx") {
    const res = await mammoth.extractRawText({ buffer });
    return [{ content: res.value || "", pageNumber: null }];
  }

  // PDF parsing via pdf-parse with per-page text capture
  const pdfParseModule = await import("pdf-parse");
  const pdfParse = pdfParseModule.default || pdfParseModule;
  const pageTexts: TextSegment[] = [];

  const data = await pdfParse(buffer, {
    pagerender: async (pageData: {
      getTextContent: () => Promise<{ items: Array<{ str: string }> }>;
      pageIndex: number;
    }) => {
      const content = await pageData.getTextContent();
      const text = content.items.map((it) => it.str).join(" ");
      pageTexts.push({
        content: text,
        pageNumber: pageData.pageIndex + 1,
      });
      return text;
    },
  });

  if (pageTexts.length > 0) {
    return pageTexts.filter((p) => p.content.trim().length > 0);
  }
  return [{ content: data.text || "", pageNumber: 1 }];
}

export async function scrapeWebsiteText(url: string): Promise<{
  title: string;
  segments: TextSegment[];
}> {
  if (!isValidExternalUrl(url)) {
    throw new Error("Invalid or restricted URL. Provide a public http(s) website URL.");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "AgentForgeBot/1.0 (+https://agentforge.local)",
        Accept: "text/html,application/xhtml+xml,text/plain",
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch URL (HTTP ${res.status}).`);
    }

    const html = await res.text();
    const $ = cheerio.load(html);
    $("script, style, noscript, svg, iframe, nav, footer, header").remove();
    const title = ($("title").first().text() || new URL(url).hostname).trim();
    const text = $("body")
      .text()
      .replace(/\s+\n/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();

    if (text.length < 30) {
      throw new Error("Could not extract meaningful visible text from this URL.");
    }

    return {
      title: title.slice(0, 120),
      segments: [{ content: text.slice(0, 100_000), pageNumber: null }],
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function ingestKnowledgeSource(params: {
  sourceId: string;
  agentId: string;
  workspaceId: string;
  title: string;
  type: SourceType;
  segments: TextSegment[];
}) {
  const db = getSupabaseAdmin();
  try {
    const chunks = chunkSegments(params.segments);
    if (chunks.length === 0) {
      throw new Error("No extractable text found in this source.");
    }

    // Cap at 150 chunks per source to avoid excessive latency/cost
    const bounded = chunks.slice(0, 150);
    const embeddings = await embedBatch(bounded.map((c) => c.content));

    // Delete any existing chunks for this source (for reprocess)
    await db.from("chunks").delete().eq("source_id", params.sourceId);

    const rows = bounded.map((c, i) => ({
      agent_id: params.agentId,
      source_id: params.sourceId,
      content: c.content,
      page_number: c.pageNumber,
      chunk_index: c.chunkIndex,
      metadata: { title: params.title, type: params.type },
      embedding: embeddings[i],
    }));

    const batchSize = 50;
    for (let i = 0; i < rows.length; i += batchSize) {
      const { error } = await db.from("chunks").insert(rows.slice(i, i + batchSize));
      if (error) throw new Error(error.message);
    }

    await db
      .from("knowledge_sources")
      .update({
        status: "ready",
        chunk_count: rows.length,
        error_message: null,
      })
      .eq("id", params.sourceId);

    return { chunkCount: rows.length };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to process knowledge source.";
    await db
      .from("knowledge_sources")
      .update({
        status: "failed",
        error_message: message,
      })
      .eq("id", params.sourceId);
    throw err;
  }
}

export interface RetrievedChunk {
  id: string;
  source_id: string;
  source_title: string;
  source_type: string;
  content: string;
  page_number: number | null;
  similarity: number;
}

export async function retrieveAgentChunks(
  agentId: string,
  query: string,
  matchCount = 6,
  matchThreshold = 0.32
): Promise<{ chunks: RetrievedChunk[]; citations: Citation[] }> {
  const db = getSupabaseAdmin();
  const queryEmbedding = await embedText(query);

  const { data, error } = await db.rpc("match_chunks", {
    query_embedding: queryEmbedding,
    match_agent_id: agentId,
    match_threshold: matchThreshold,
    match_count: matchCount,
  });

  if (error) {
    console.error("[RAG match_chunks error]", error.message);
    return { chunks: [], citations: [] };
  }

  const chunks = (data || []) as RetrievedChunk[];
  const seen = new Set<string>();
  const citations: Citation[] = [];

  for (const c of chunks) {
    const key = `${c.source_id}:${c.page_number ?? "na"}`;
    if (!seen.has(key)) {
      seen.add(key);
      citations.push({
        sourceId: c.source_id,
        title: c.source_title,
        type: c.source_type,
        pageNumber: c.page_number,
        similarity: Number(c.similarity.toFixed(3)),
        excerpt: c.content.slice(0, 160),
      });
    }
  }

  return { chunks, citations };
}
