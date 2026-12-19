"use client";

import React, { useEffect, useState, useCallback } from "react";
import { HelpCircle, Plus, CheckCircle2, Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { UnansweredQuestion } from "@/types";

export default function UnansweredPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [questions, setQuestions] = useState<UnansweredQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"open" | "resolved" | "all">("open");
  const [selected, setSelected] = useState<UnansweredQuestion | null>(null);
  const [answer, setAnswer] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const q = filter === "all" ? "" : `&status=${filter}`;
      const res = await apiFetch<{ questions: UnansweredQuestion[] }>(
        `/api/unanswered?workspaceId=${activeWorkspaceId}${q}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setQuestions(res.questions);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, filter, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function addFaq(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || answer.trim().length < 5) return;
    setSaving(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/unanswered/${selected.id}/faq`, {
        method: "POST",
        token,
        workspaceId: activeWorkspaceId,
        body: JSON.stringify({ answer: answer.trim() }),
      });
      toast.success("FAQ embedded into the agent's knowledge base!");
      setSelected(null);
      setAnswer("");
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to embed FAQ");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    try {
      const token = await getToken();
      await apiFetch(`/api/unanswered/${id}`, {
        method: "DELETE",
        token,
        workspaceId: activeWorkspaceId,
      });
      setQuestions((prev) => prev.filter((x) => x.id !== id));
      toast.success("Removed question");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <HelpCircle className="h-5 w-5 text-amber-500" />
            Unanswered Questions
          </h1>
          <p className="text-sm text-muted-foreground">
            Click &quot;Add to FAQ&quot; on any gap to instantly embed the answer into that
            agent&apos;s knowledge base.
          </p>
        </div>
        <div className="flex gap-1.5">
          {(["open", "resolved", "all"] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={filter === s ? "default" : "outline"}
              className="capitalize"
              onClick={() => setFilter(s)}
            >
              {s}
            </Button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : questions.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No {filter === "all" ? "" : filter} unanswered questions right now.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <Card key={q.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="font-medium text-sm">{q.question}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline">{q.agent?.name || "Agent"}</Badge>
                    <Badge
                      variant={q.status === "resolved" ? "success" : "warning"}
                      className="capitalize gap-1"
                    >
                      {q.status === "resolved" && <CheckCircle2 className="h-3 w-3" />}
                      {q.status}
                    </Badge>
                    <span>{new Date(q.created_at).toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {q.status !== "resolved" && (
                    <Button
                      size="sm"
                      onClick={() => {
                        setSelected(q);
                        setAnswer("");
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add to FAQ
                    </Button>
                  )}
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-destructive"
                    onClick={() => remove(q.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent>
            <form onSubmit={addFaq} className="space-y-4">
              <DialogHeader>
                <DialogTitle>Add Answer to FAQ</DialogTitle>
                <DialogDescription>
                  This Q&amp;A will be embedded into{" "}
                  <strong>{selected.agent?.name}</strong>&apos;s knowledge base immediately.
                </DialogDescription>
              </DialogHeader>
              <div className="rounded-lg bg-muted p-3 text-sm font-medium">
                {selected.question}
              </div>
              <Textarea
                rows={5}
                placeholder="Write the exact answer your agent should give next time..."
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                required
                minLength={5}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Embed & Resolve
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
