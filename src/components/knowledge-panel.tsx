"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  FileText,
  Globe,
  Type,
  Upload,
  Trash2,
  RefreshCw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./auth-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "./ui/button";
import { Input, Label, Textarea } from "./ui/input";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { formatBytes } from "@/lib/utils";
import type { KnowledgeSource } from "@/types";

export function KnowledgePanel({ agentId }: { agentId: string }) {
  const { getToken } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [sources, setSources] = useState<KnowledgeSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [mode, setMode] = useState<"file" | "url" | "text">("file");
  const [urlInput, setUrlInput] = useState("");
  const [urlTitle, setUrlTitle] = useState("");
  const [textTitle, setTextTitle] = useState("");
  const [textContent, setTextContent] = useState("");

  const loadSources = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ sources: KnowledgeSource[] }>(
        `/api/agents/${agentId}/knowledge`,
        { token }
      );
      setSources(data.sources);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load sources");
    } finally {
      setLoading(false);
    }
  }, [agentId, getToken]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const token = await getToken();
      const form = new FormData();
      form.append("file", file);
      const data = await apiFetch<{ source: KnowledgeSource }>(
        `/api/agents/${agentId}/knowledge`,
        { method: "POST", body: form, token }
      );
      if (data.source.status === "failed") {
        toast.error(data.source.error_message || "Failed to process file");
      } else {
        toast.success(
          `Processed "${data.source.title}" (${data.source.chunk_count} chunks)`
        );
      }
      await loadSources();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "File upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleUrlSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ source: KnowledgeSource }>(
        `/api/agents/${agentId}/knowledge`,
        {
          method: "POST",
          token,
          body: JSON.stringify({
            type: "url",
            url: urlInput.trim(),
            title: urlTitle.trim() || undefined,
          }),
        }
      );
      if (data.source.status === "failed") {
        toast.error(data.source.error_message || "Failed to scrape website");
      } else {
        toast.success(
          `Indexed "${data.source.title}" (${data.source.chunk_count} chunks)`
        );
        setUrlInput("");
        setUrlTitle("");
      }
      await loadSources();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Website ingestion failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleTextSubmit(e: React.FormEvent) {
    e.preventDefault();
    setUploading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ source: KnowledgeSource }>(
        `/api/agents/${agentId}/knowledge`,
        {
          method: "POST",
          token,
          body: JSON.stringify({
            type: "text",
            title: textTitle.trim(),
            content: textContent.trim(),
          }),
        }
      );
      toast.success(
        `Added "${data.source.title}" (${data.source.chunk_count} chunks)`
      );
      setTextTitle("");
      setTextContent("");
      await loadSources();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Text ingestion failed");
    } finally {
      setUploading(false);
    }
  }

  async function handleReprocess(source: KnowledgeSource) {
    setBusyId(source.id);
    try {
      const token = await getToken();
      const data = await apiFetch<{ source: KnowledgeSource }>(
        `/api/agents/${agentId}/knowledge/${source.id}/reprocess`,
        { method: "POST", token }
      );
      toast.success(`Reprocessed "${data.source.title}" (${data.source.chunk_count} chunks)`);
      await loadSources();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Reprocess failed");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(source: KnowledgeSource) {
    if (!window.confirm(`Remove "${source.title}" and all its vector chunks?`)) return;
    setBusyId(source.id);
    try {
      const token = await getToken();
      await apiFetch(`/api/agents/${agentId}/knowledge/${source.id}`, {
        method: "DELETE",
        token,
      });
      toast.success("Source deleted");
      setSources((prev) => prev.filter((s) => s.id !== source.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusyId(null);
    }
  }

  const totalChunks = sources.reduce((sum, s) => sum + (s.chunk_count || 0), 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Knowledge Source</CardTitle>
          <CardDescription>
            Content is extracted, split into ~800-character overlapping chunks, embedded
            with Gemini, and stored strictly for this agent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={mode === "file" ? "default" : "outline"}
              onClick={() => setMode("file")}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload PDF / DOCX / TXT
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "url" ? "default" : "outline"}
              onClick={() => setMode("url")}
            >
              <Globe className="h-3.5 w-3.5" />
              Website URL
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === "text" ? "default" : "outline"}
              onClick={() => setMode("text")}
            >
              <Type className="h-3.5 w-3.5" />
              Paste Text / FAQ
            </Button>
          </div>

          {mode === "file" && (
            <div className="rounded-xl border-2 border-dashed p-8 text-center space-y-3 bg-muted/30">
              <FileText className="h-8 w-8 mx-auto text-primary" />
              <div className="space-y-1">
                <p className="text-sm font-medium">
                  Upload PDF, DOCX, or TXT (max 15 MB)
                </p>
                <p className="text-xs text-muted-foreground">
                  PDF page numbers are tracked automatically for citations.
                </p>
              </div>
              <Button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting & Embedding...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    Choose File
                  </>
                )}
              </Button>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>
          )}

          {mode === "url" && (
            <form onSubmit={handleUrlSubmit} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="url">Website URL</Label>
                  <Input
                    id="url"
                    type="url"
                    placeholder="https://yourbusiness.com/faq"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="urlTitle">Custom Label (optional)</Label>
                  <Input
                    id="urlTitle"
                    placeholder="e.g., Official FAQ Page"
                    value={urlTitle}
                    onChange={(e) => setUrlTitle(e.target.value)}
                  />
                </div>
              </div>
              <Button type="submit" disabled={uploading}>
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                Scrape & Index Website
              </Button>
            </form>
          )}

          {mode === "text" && (
            <form onSubmit={handleTextSubmit} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="textTitle">Title</Label>
                <Input
                  id="textTitle"
                  placeholder="e.g., Pricing & Refund Policy"
                  value={textTitle}
                  onChange={(e) => setTextTitle(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="textContent">Content</Label>
                <Textarea
                  id="textContent"
                  rows={6}
                  placeholder="Paste FAQs, product details, policies, or business hours..."
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  required
                  minLength={10}
                />
              </div>
              <Button type="submit" disabled={uploading}>
                {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
                Embed & Save Text
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <div>
            <CardTitle className="text-base">
              Indexed Sources ({sources.length})
            </CardTitle>
            <CardDescription>{totalChunks} total vector chunks stored</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={loadSources}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : sources.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No knowledge sources uploaded yet. Add a PDF, URL, or text above so this
              agent can answer accurately with citations.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                      {src.type === "url" ? (
                        <Globe className="h-4 w-4" />
                      ) : src.type === "faq" ? (
                        <HelpCircle className="h-4 w-4" />
                      ) : src.type === "text" ? (
                        <Type className="h-4 w-4" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-medium truncate">{src.title}</p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <Badge variant="outline" className="uppercase text-[10px]">
                          {src.type}
                        </Badge>
                        {src.status === "ready" && (
                          <Badge variant="success" className="gap-1 text-[10px]">
                            <CheckCircle2 className="h-3 w-3" />
                            Ready
                          </Badge>
                        )}
                        {src.status === "processing" && (
                          <Badge variant="warning" className="gap-1 text-[10px]">
                            <Clock className="h-3 w-3" />
                            Processing
                          </Badge>
                        )}
                        {src.status === "failed" && (
                          <Badge variant="destructive" className="gap-1 text-[10px]">
                            <AlertCircle className="h-3 w-3" />
                            Failed
                          </Badge>
                        )}
                        <span>{src.chunk_count} chunks</span>
                        {src.file_size ? <span>{formatBytes(src.file_size)}</span> : null}
                      </div>
                      {src.error_message && (
                        <p className="text-xs text-destructive">{src.error_message}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      title="Re-embed / Reprocess"
                      disabled={busyId === src.id}
                      onClick={() => handleReprocess(src)}
                    >
                      {busyId === src.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      title="Delete source"
                      disabled={busyId === src.id}
                      onClick={() => handleDelete(src)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
