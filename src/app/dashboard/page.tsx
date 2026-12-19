"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Sparkles,
  Copy,
  Trash2,
  MessageSquare,
  Code2,
  Pencil,
  BookOpen,
  LayoutTemplate,
  Bot,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { AgentAvatar } from "@/components/agent-avatar";
import { Button } from "@/components/ui/button";
import { Badge, Card, CardContent, Skeleton } from "@/components/ui/card";
import type { Agent } from "@/types";

export default function DashboardAgentsPage() {
  const router = useRouter();
  const { user, getToken } = useAuth();
  const { activeWorkspaceId, activeWorkspace } = useWorkspace();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadAgents = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agents: Agent[] }>(
        `/api/agents?workspaceId=${activeWorkspaceId}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setAgents(data.agents);
    } catch {
      // handled gracefully by workspace config banner
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, getToken]);

  useEffect(() => {
    loadAgents();
  }, [loadAgents]);

  async function handleDuplicate(agent: Agent) {
    setBusyId(agent.id);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>(
        `/api/agents/${agent.id}/duplicate`,
        { method: "POST", token }
      );
      toast.success(`Duplicated as "${data.agent.name}"`);
      await loadAgents();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to duplicate");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(agent: Agent) {
    if (!window.confirm(`Delete "${agent.name}" and all its knowledge and chats?`)) {
      return;
    }
    setBusyId(agent.id);
    try {
      const token = await getToken();
      await apiFetch(`/api/agents/${agent.id}`, { method: "DELETE", token });
      toast.success(`Deleted "${agent.name}"`);
      setAgents((prev) => prev.filter((a) => a.id !== agent.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete");
    } finally {
      setBusyId(null);
    }
  }

  const canEdit =
    !activeWorkspace || ["owner", "admin", "editor"].includes(activeWorkspace.role);
  const canDelete =
    !activeWorkspace || ["owner", "admin"].includes(activeWorkspace.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Your AI Agents</h1>
          <p className="text-sm text-muted-foreground">
            Create, train, customize, and deploy specialized chatbots for your business.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/dashboard/templates">
              <LayoutTemplate className="h-4 w-4" />
              Templates
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard/master-ai">
              <Sparkles className="h-4 w-4" />
              Build with Master AI
            </Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard/agents/new">
              <Plus className="h-4 w-4" />
              New Agent
            </Link>
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-11 w-11 rounded-xl" />
                  <div className="space-y-2 flex-1">
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-3 w-1/3" />
                  </div>
                </div>
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : agents.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-14 flex flex-col items-center text-center space-y-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Bot className="h-7 w-7" />
            </div>
            <div className="space-y-1 max-w-md">
              <h2 className="text-lg font-semibold">No agents yet</h2>
              <p className="text-sm text-muted-foreground">
                Describe your business to Master AI, clone one of our 8 ready-made
                templates, or build an agent manually.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2 pt-2">
              <Button asChild>
                <Link href="/dashboard/master-ai">
                  <Sparkles className="h-4 w-4" />
                  Start with Master AI
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/templates">Browse Templates</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/dashboard/agents/new">Create Manually</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((agent) => (
            <Card
              key={agent.id}
              className="group flex flex-col justify-between hover:border-primary/50 transition-all hover:shadow-md"
            >
              <CardContent className="p-5 space-y-4 flex-1 flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AgentAvatar
                      type={agent.avatar_type}
                      icon={agent.avatar_icon}
                      color={agent.avatar_color}
                      url={agent.avatar_url}
                      name={agent.name}
                      size="md"
                    />
                    <div className="min-w-0">
                      <h3 className="font-semibold truncate">{agent.name}</h3>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <Badge
                          variant={
                            agent.status === "active"
                              ? "success"
                              : agent.status === "paused"
                              ? "warning"
                              : "secondary"
                          }
                          className="capitalize text-[10px] px-2 py-0"
                        >
                          {agent.status}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground capitalize">
                          {agent.personality}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-muted-foreground line-clamp-2 flex-1">
                  {agent.description || "No description provided."}
                </p>

                <div className="flex items-center gap-4 text-xs text-muted-foreground border-t pt-3">
                  <span className="flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5" />
                    {agent.knowledge_count ?? 0} sources
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="h-3.5 w-3.5" />
                    {agent.conversation_count ?? 0} chats
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Button
                    size="sm"
                    variant="default"
                    className="flex-1"
                    onClick={() => router.push(`/dashboard/agents/${agent.id}?tab=chat`)}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Test
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/dashboard/agents/${agent.id}`)}
                    title="Edit"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => router.push(`/dashboard/agents/${agent.id}?tab=embed`)}
                    title="Embed & Share"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Embed
                  </Button>
                  {canEdit && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      title="Duplicate"
                      disabled={busyId === agent.id}
                      onClick={() => handleDuplicate(agent)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      title="Delete"
                      disabled={busyId === agent.id}
                      onClick={() => handleDelete(agent)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
