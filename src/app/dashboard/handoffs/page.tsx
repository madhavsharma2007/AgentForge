"use client";

import React, { useEffect, useState, useCallback } from "react";
import { HeadphonesIcon, CheckCircle2, Eye, Mail, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { HandoffRequest } from "@/types";

export default function HandoffsPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [items, setItems] = useState<HandoffRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<HandoffRequest | null>(null);

  const load = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ handoffs: HandoffRequest[] }>(
        `/api/handoffs?workspaceId=${activeWorkspaceId}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setItems(res.handoffs);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleStatus(item: HandoffRequest) {
    const next = item.status === "open" ? "resolved" : "open";
    try {
      const token = await getToken();
      await apiFetch(`/api/handoffs/${item.id}`, {
        method: "PATCH",
        token,
        workspaceId: activeWorkspaceId,
        body: JSON.stringify({ status: next }),
      });
      toast.success(`Marked as ${next}`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <HeadphonesIcon className="h-5 w-5 text-primary" />
          Human Handoff Queue
        </h1>
        <p className="text-sm text-muted-foreground">
          All visitor escalations are saved here — even if email delivery isn&apos;t
          configured yet.
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No handoff requests yet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((h) => (
            <Card key={h.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{h.agent?.name || "Agent"}</Badge>
                    <Badge
                      variant={h.status === "resolved" ? "success" : "warning"}
                      className="capitalize"
                    >
                      {h.status}
                    </Badge>
                    {h.email_sent && (
                      <Badge variant="secondary" className="gap-1">
                        <Mail className="h-3 w-3" /> Email sent
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm font-medium">{h.reason}</p>
                  <p className="text-xs text-muted-foreground">
                    Contact: <strong>{h.visitor_contact || "Not provided"}</strong> •{" "}
                    {new Date(h.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2 shrink-0">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSelected(h)}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Transcript
                  </Button>
                  <Button
                    size="sm"
                    variant={h.status === "open" ? "default" : "outline"}
                    onClick={() => toggleStatus(h)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {h.status === "open" ? "Resolve" : "Reopen"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(o) => !o && setSelected(null)}>
        {selected && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Transcript — {selected.agent?.name || "Agent"}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
              {(selected.transcript || []).length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  No transcript attached.
                </p>
              ) : (
                selected.transcript.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-lg p-3 text-sm ${
                      m.role === "user" ? "bg-primary/10 ml-8" : "bg-muted mr-8"
                    }`}
                  >
                    <p className="text-[10px] uppercase font-semibold text-muted-foreground mb-1">
                      {m.role}
                    </p>
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                ))
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
