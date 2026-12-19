"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Eye, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { AGENT_TEMPLATES, type AgentTemplate } from "@/lib/templates";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { AgentAvatar } from "@/components/agent-avatar";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DEFAULT_THEME } from "@/lib/utils";
import type { Agent } from "@/types";

export default function TemplatesPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [preview, setPreview] = useState<AgentTemplate | null>(null);
  const [cloningId, setCloningId] = useState<string | null>(null);

  async function cloneTemplate(tpl: AgentTemplate) {
    setCloningId(tpl.id);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>("/api/agents", {
        method: "POST",
        token,
        workspaceId: activeWorkspaceId,
        body: JSON.stringify({
          workspace_id: activeWorkspaceId || undefined,
          name: tpl.name,
          description: tpl.description,
          system_prompt: tpl.system_prompt,
          personality: tpl.personality,
          avatar_type: "icon",
          avatar_icon: tpl.avatar_icon,
          avatar_color: tpl.avatar_color,
          starter_questions: tpl.starter_questions,
          theme: {
            ...DEFAULT_THEME,
            primaryColor: tpl.avatar_color,
            userBubbleColor: tpl.avatar_color,
            welcomeMessage: tpl.welcome_message,
          },
        }),
      });
      toast.success(`Cloned "${tpl.name}" into your workspace!`);
      router.push(`/dashboard/agents/${data.agent.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to clone template");
    } finally {
      setCloningId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-primary" />
          Prompt Templates
        </h1>
        <p className="text-sm text-muted-foreground">
          {AGENT_TEMPLATES.length} ready-made industry agents. Clone any template, customize
          its prompt, and upload your own documents.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {AGENT_TEMPLATES.map((tpl) => (
          <Card key={tpl.id} className="flex flex-col hover:border-primary/50 transition-all">
            <CardContent className="p-5 flex-1 flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <AgentAvatar
                  icon={tpl.avatar_icon}
                  color={tpl.avatar_color}
                  size="md"
                  name={tpl.name}
                />
                <div className="min-w-0">
                  <Badge variant="secondary" className="text-[10px] mb-1">
                    {tpl.category}
                  </Badge>
                  <h3 className="font-semibold text-sm truncate">{tpl.name}</h3>
                </div>
              </div>
              <p className="text-xs text-muted-foreground line-clamp-3 flex-1">
                {tpl.description}
              </p>
              <div className="text-[11px] text-muted-foreground capitalize">
                Personality: <span className="font-medium text-foreground">{tpl.personality}</span>
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  size="sm"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setPreview(tpl)}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                <Button
                  size="sm"
                  className="flex-1"
                  disabled={cloningId === tpl.id}
                  onClick={() => cloneTemplate(tpl)}
                >
                  {cloningId === tpl.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Clone
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={Boolean(preview)} onOpenChange={(o) => !o && setPreview(null)}>
        {preview && (
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <div className="flex items-center gap-3">
                <AgentAvatar
                  icon={preview.avatar_icon}
                  color={preview.avatar_color}
                  size="md"
                />
                <div>
                  <DialogTitle>{preview.name}</DialogTitle>
                  <DialogDescription>
                    {preview.category} • {preview.personality} personality
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground mb-1">
                  System Prompt
                </p>
                <pre className="rounded-lg bg-muted p-3 text-xs font-mono whitespace-pre-wrap">
                  {preview.system_prompt}
                </pre>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">
                  Starter Questions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.starter_questions.map((q) => (
                    <Badge key={q} variant="outline">
                      {q}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPreview(null)}>
                Close
              </Button>
              <Button
                disabled={cloningId === preview.id}
                onClick={() => cloneTemplate(preview)}
              >
                {cloningId === preview.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Clone & Edit Agent
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
