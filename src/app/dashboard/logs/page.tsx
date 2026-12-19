"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  MessageSquareText,
  Download,
  Search,
  ThumbsUp,
  ThumbsDown,
  Loader2,
  Eye,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/controls";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { languageLabel } from "@/lib/language";
import type { ChatMessage, LanguageCode } from "@/types";

interface LogRow {
  id: string;
  agent_name: string;
  channel: string;
  language: LanguageCode;
  started_at: string;
  message_count: number;
  preview: string;
  up_count: number;
  down_count: number;
}

export default function LogsPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [language, setLanguage] = useState("");
  const [feedback, setFeedback] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const [transcript, setTranscript] = useState<ChatMessage[] | null>(null);
  const [transcriptTitle, setTranscriptTitle] = useState("");

  const load = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const params = new URLSearchParams({ workspaceId: activeWorkspaceId });
      if (search.trim()) params.set("q", search.trim());
      if (language) params.set("language", language);
      if (feedback) params.set("feedback", feedback);
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await apiFetch<{ conversations: LogRow[] }>(
        `/api/logs?${params.toString()}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setLogs(res.conversations);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, search, language, feedback, from, to, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function openTranscript(row: LogRow) {
    try {
      const token = await getToken();
      const res = await apiFetch<{ messages: ChatMessage[] }>(
        `/api/logs/${row.id}?workspaceId=${activeWorkspaceId}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setTranscriptTitle(`${row.agent_name} — ${new Date(row.started_at).toLocaleString()}`);
      setTranscript(res.messages);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load transcript");
    }
  }

  async function exportCsv() {
    try {
      const token = await getToken();
      const res = await fetch(
        `/api/logs/export?workspaceId=${activeWorkspaceId}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            "x-workspace-id": activeWorkspaceId || "",
          },
        }
      );
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "agentforge-chat-logs.csv";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Chat logs CSV exported!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <MessageSquareText className="h-5 w-5 text-primary" />
            Conversation Logs
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter by date, language or feedback, inspect transcripts, and export CSV.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search messages..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <SelectNative value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="">All languages</option>
            <option value="en">English</option>
            <option value="hi">Hindi</option>
            <option value="hinglish">Hinglish</option>
          </SelectNative>
          <SelectNative value={feedback} onChange={(e) => setFeedback(e.target.value)}>
            <option value="">All feedback</option>
            <option value="up">Has thumbs up</option>
            <option value="down">Has thumbs down</option>
          </SelectNative>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : logs.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No conversations match your filters yet.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3 font-medium">Agent</th>
                  <th className="text-left p-3 font-medium">Preview</th>
                  <th className="text-left p-3 font-medium">Channel</th>
                  <th className="text-left p-3 font-medium">Language</th>
                  <th className="text-left p-3 font-medium">Feedback</th>
                  <th className="text-left p-3 font-medium">Date</th>
                  <th className="text-right p-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {logs.map((row) => (
                  <tr key={row.id} className="hover:bg-muted/30">
                    <td className="p-3 font-medium whitespace-nowrap">{row.agent_name}</td>
                    <td className="p-3 max-w-xs truncate text-muted-foreground">
                      {row.preview || "—"}
                    </td>
                    <td className="p-3">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {row.channel}
                      </Badge>
                    </td>
                    <td className="p-3 text-xs">{languageLabel(row.language)}</td>
                    <td className="p-3">
                      <div className="flex items-center gap-2 text-xs">
                        {row.up_count > 0 && (
                          <span className="flex items-center gap-0.5 text-emerald-600">
                            <ThumbsUp className="h-3 w-3" /> {row.up_count}
                          </span>
                        )}
                        {row.down_count > 0 && (
                          <span className="flex items-center gap-0.5 text-red-500">
                            <ThumbsDown className="h-3 w-3" /> {row.down_count}
                          </span>
                        )}
                        {row.up_count === 0 && row.down_count === 0 && (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </div>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(row.started_at).toLocaleString()}
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openTranscript(row)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={Boolean(transcript)} onOpenChange={(o) => !o && setTranscript(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{transcriptTitle}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
            {(transcript || []).map((m) => (
              <div
                key={m.id}
                className={`rounded-xl p-3 text-sm ${
                  m.role === "user"
                    ? "bg-primary/10 ml-10"
                    : "bg-muted mr-10"
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground mb-1">
                  <span className="uppercase font-semibold">{m.role}</span>
                  <span>
                    {m.response_time_ms ? `${m.response_time_ms} ms • ` : ""}
                    {languageLabel(m.language)}
                  </span>
                </div>
                <p className="whitespace-pre-wrap">{m.content}</p>
                {m.feedback && (
                  <p className="text-xs mt-1.5 text-muted-foreground">
                    Feedback: <strong>{m.feedback.rating}</strong>
                    {m.feedback.comment ? ` — "${m.feedback.comment}"` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
