"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { ChatWidgetUI } from "@/components/chat-widget-ui";
import type { AgentTheme, LeadConfig } from "@/types";
import { DEFAULT_THEME } from "@/lib/utils";

interface PublicAgent {
  slug: string;
  name: string;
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

export default function EmbedAgentPage({ params }: { params: { slug: string } }) {
  const [agent, setAgent] = useState<PublicAgent | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/public/agents/${params.slug}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Unavailable");
        setAgent(d.agent);
      })
      .catch((e) => setError(e.message));
  }, [params.slug]);

  if (error) {
    return (
      <div className="h-screen flex items-center justify-center p-4 text-center text-sm text-slate-600 bg-white">
        {error}
      </div>
    );
  }
  if (!agent) {
    return (
      <div className="h-screen flex items-center justify-center bg-white">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-white">
      <div className="h-full [&>div]:h-full [&>div]:rounded-none [&>div]:border-0">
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
          channel="widget"
          compact
          isOfflineInitially={agent.isOffline}
          offlineMessage={agent.offline_message}
        />
      </div>
    </div>
  );
}
