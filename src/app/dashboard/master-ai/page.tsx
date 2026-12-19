"use client";

import React, { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Send,
  Loader2,
  Wand2,
  Save,
  RotateCcw,
  Plus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { AgentAvatar } from "@/components/agent-avatar";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/controls";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DEFAULT_THEME } from "@/lib/utils";
import type { Agent, Personality } from "@/types";

interface MasterMsg {
  role: "user" | "assistant";
  content: string;
}

interface DraftAgent {
  name: string;
  description: string;
  personality: Personality;
  system_prompt: string;
  starter_questions: string[];
  welcome_message: string;
  avatar_icon: string;
  avatar_color: string;
}

export default function MasterAiPage() {
  const router = useRouter();
  const { getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();

  const [messages, setMessages] = useState<MasterMsg[]>([
    {
      role: "assistant",
      content:
        "Hi! I'm Master AI. Tell me about your business and what you want your chatbot to do (for example: \"I run a dental clinic in Bengaluru and need help with timings, bookings, and FAQs\"). I'll ask a few quick questions, then design your complete agent.",
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<DraftAgent | null>(null);
  const [newStarter, setNewStarter] = useState("");
  const [saving, setSaving] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function sendTurn(textOverride?: string, forceGenerate = false) {
    const text = (textOverride ?? input).trim();
    if (!text && !forceGenerate) return;
    setInput("");
    setBusy(true);

    const updatedHistory: MasterMsg[] = text
      ? [...messages, { role: "user", content: text }]
      : messages;
    if (text) setMessages(updatedHistory);

    try {
      const token = await getToken();
      const apiMsgs = updatedHistory.filter(
        (m, i) => !(i === 0 && m.role === "assistant")
      );
      const res = await apiFetch<{
        ready: boolean;
        reply: string;
        agent?: DraftAgent;
      }>("/api/master-ai", {
        method: "POST",
        token,
        body: JSON.stringify({
          messages: apiMsgs.length > 0 ? apiMsgs : [{ role: "user", content: "Create a general customer support agent." }],
          forceGenerate,
        }),
      });

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.reply || (res.ready ? "Your agent draft is ready!" : "Could you share a bit more detail?"),
        },
      ]);

      if (res.ready && res.agent) {
        setDraft({
          name: res.agent.name || "Custom Agent",
          description: res.agent.description || "",
          personality: res.agent.personality || "friendly",
          system_prompt: res.agent.system_prompt || "",
          starter_questions: Array.isArray(res.agent.starter_questions)
            ? res.agent.starter_questions
            : [],
          welcome_message:
            res.agent.welcome_message || "Hi! How can I help you today?",
          avatar_icon: res.agent.avatar_icon || "Sparkles",
          avatar_color: res.agent.avatar_color || "#6366f1",
        });
        toast.success("Agent draft generated! Review and save below.");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Master AI request failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveAgent() {
    if (!draft) return;
    setSaving(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>("/api/agents", {
        method: "POST",
        token,
        workspaceId: activeWorkspaceId,
        body: JSON.stringify({
          workspace_id: activeWorkspaceId || undefined,
          name: draft.name,
          description: draft.description,
          personality: draft.personality,
          system_prompt: draft.system_prompt,
          starter_questions: draft.starter_questions,
          avatar_type: "icon",
          avatar_icon: draft.avatar_icon,
          avatar_color: draft.avatar_color,
          theme: {
            ...DEFAULT_THEME,
            primaryColor: draft.avatar_color,
            userBubbleColor: draft.avatar_color,
            welcomeMessage: draft.welcome_message,
          },
        }),
      });
      toast.success(`Saved "${data.agent.name}"!`);
      router.push(`/dashboard/agents/${data.agent.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save agent");
    } finally {
      setSaving(false);
    }
  }

  function reset() {
    setDraft(null);
    setMessages([
      {
        role: "assistant",
        content:
          "Hi! I'm Master AI. Describe your business and goals, and I'll craft your custom AI agent.",
      },
    ]);
  }

  const userTurns = messages.filter((m) => m.role === "user").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Master AI Agent Builder
          </h1>
          <p className="text-sm text-muted-foreground">
            Describe your business in plain English, Hindi, or Hinglish. Master AI will
            ask 2–4 follow-up questions and build your agent automatically.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={reset}>
          <RotateCcw className="h-3.5 w-3.5" />
          Start Over
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Conversation Column */}
        <Card className="lg:col-span-6 flex flex-col h-[620px]">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-base">Conversation with Master AI</CardTitle>
            <CardDescription>
              Chat naturally to refine your agent&apos;s behavior.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === "user"
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl bg-muted px-4 py-2.5 text-sm inline-flex items-center gap-2 text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Master AI is thinking...
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </CardContent>
          <div className="p-3 border-t space-y-2">
            {userTurns >= 1 && !draft && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={busy}
                onClick={() => sendTurn("", true)}
              >
                <Wand2 className="h-3.5 w-3.5" />
                Generate Agent Draft Now
              </Button>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendTurn();
              }}
              className="flex gap-2"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Describe your business or answer Master AI..."
                disabled={busy}
              />
              <Button type="submit" size="icon" disabled={busy || !input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </form>
          </div>
        </Card>

        {/* Generated Draft Editor */}
        <Card className="lg:col-span-6 flex flex-col h-[620px]">
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-base">Generated Agent Preview</CardTitle>
            <CardDescription>
              Edit any field before saving your new agent to the workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto p-5">
            {!draft ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-3 text-muted-foreground">
                <div className="h-14 w-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                  <Wand2 className="h-7 w-7" />
                </div>
                <p className="text-sm max-w-xs">
                  Tell Master AI about your business on the left. Once ready, your
                  agent&apos;s name, prompt, personality, and starter questions will appear
                  here for editing.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <AgentAvatar
                    icon={draft.avatar_icon}
                    color={draft.avatar_color}
                    size="lg"
                    name={draft.name}
                  />
                  <div className="flex-1 space-y-1">
                    <Label>Agent Name</Label>
                    <Input
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Personality</Label>
                    <SelectNative
                      value={draft.personality}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          personality: e.target.value as Personality,
                        })
                      }
                    >
                      <option value="friendly">Friendly</option>
                      <option value="professional">Professional</option>
                      <option value="funny">Funny</option>
                      <option value="strict">Strict & Factual</option>
                    </SelectNative>
                  </div>
                  <div className="space-y-1">
                    <Label>Welcome Message</Label>
                    <Input
                      value={draft.welcome_message}
                      onChange={(e) =>
                        setDraft({ ...draft, welcome_message: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <Label>Description</Label>
                  <Input
                    value={draft.description}
                    onChange={(e) =>
                      setDraft({ ...draft, description: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-1">
                  <Label>System Prompt</Label>
                  <Textarea
                    rows={7}
                    value={draft.system_prompt}
                    onChange={(e) =>
                      setDraft({ ...draft, system_prompt: e.target.value })
                    }
                  />
                </div>

                <div className="space-y-2">
                  <Label>Suggested Starter Questions</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {draft.starter_questions.map((q, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-xs"
                      >
                        {q}
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              starter_questions: draft.starter_questions.filter(
                                (_, idx) => idx !== i
                              ),
                            })
                          }
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add starter question..."
                      value={newStarter}
                      onChange={(e) => setNewStarter(e.target.value)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        if (newStarter.trim()) {
                          setDraft({
                            ...draft,
                            starter_questions: [
                              ...draft.starter_questions,
                              newStarter.trim(),
                            ],
                          });
                          setNewStarter("");
                        }
                      }}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </CardContent>
          {draft && (
            <div className="p-3 border-t">
              <Button className="w-full" disabled={saving} onClick={saveAgent}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save as New Agent
              </Button>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
