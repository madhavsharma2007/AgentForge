"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Sparkles, AlertCircle } from "lucide-react";
import { ChatWidgetUI } from "@/components/chat-widget-ui";
import { AgentAvatar } from "@/components/agent-avatar";
import type { AgentTheme, LeadConfig } from "@/types";
import { DEFAULT_THEME } from "@/lib/utils";

interface PublicAgent {
  id: string;
  slug: string;
  name: string;
  description: string;
  avatar_type: "icon" | "image";
  avatar_icon: string;
  avatar_color: string;
  avatar_url: string | null;
  starter_questions: string[];
  theme: AgentTheme;
  lead_config: LeadConfig;
  offline_message: string;
  isOffline: boolean;
}

export default function PublicAgentPage({ params }: { params: { slug: string } }) {
  const [agent, setAgent] = useState<PublicAgent | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/public/agents/${params.slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Agent unavailable");
        setAgent(d.agent);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [params.slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !agent) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center space-y-3 bg-slate-50 dark:bg-slate-950">
        <AlertCircle className="h-10 w-10 text-destructive" />
        <h1 className="text-xl font-bold">Agent Unavailable</h1>
        <p className="text-sm text-muted-foreground max-w-md">
          {error || "This agent link could not be found."}
        </p>
        <Link href="/" className="text-sm text-primary hover:underline">
          Powered by AgentForge
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 dark:from-slate-950 dark:via-slate-950 dark:to-indigo-950/30 flex flex-col">
      <header className="border-b bg-background/80 backdrop-blur px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <AgentAvatar
              type={agent.avatar_type}
              icon={agent.avatar_icon}
              color={agent.avatar_color}
              url={agent.avatar_url}
              name={agent.name}
              size="sm"
            />
            <div className="min-w-0">
              <h1 className="font-semibold text-sm truncate">{agent.name}</h1>
              {agent.description && (
                <p className="text-xs text-muted-foreground truncate">
                  {agent.description}
                </p>
              )}
            </div>
          </div>
          <Link
            href="/"
            className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            AgentForge
          </Link>
        </div>
      </header>
      <main className="flex-1 max-w-3xl w-full mx-auto p-4 flex flex-col justify-center">
        <ChatWidgetUI
          endpoint={`/api/public/agents/${agent.slug}/chat`}
          feedbackEndpoint={`/api/public/agents/${agent.slug}/feedback`}
          leadsEndpoint={`/api/public/agents/${agent.slug}/leads`}
          handoffEndpoint={`/api/public/agents/${agent.slug}/handoff`}
          agentName={agent.name}
          avatarType={agent.avatar_type}
          avatarIcon={agent.avatar_icon}
          avatarColor={agent.avatar_color}
          avatarUrl={agent.avatar_url}
          theme={{ ...DEFAULT_THEME, ...(agent.theme || {}) }}
          starterQuestions={agent.starter_questions}
          leadConfig={agent.lead_config}
          channel="public"
          isOfflineInitially={agent.isOffline}
          offlineMessage={agent.offline_message}
        />
      </main>
    </div>
  );
}
