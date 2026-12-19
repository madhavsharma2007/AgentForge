"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  X,
  ExternalLink,
  Shield,
  Store,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { apiFetch } from "@/lib/api-client";
import { AvatarPicker } from "@/components/avatar-picker";
import { PromptVersionsPanel } from "@/components/prompt-versions-panel";
import { KnowledgePanel } from "@/components/knowledge-panel";
import { ChatWidgetUI } from "@/components/chat-widget-ui";
import { EmbedTelegramPanel } from "@/components/embed-telegram-panel";
import { AgentAvatar } from "@/components/agent-avatar";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Switch,
  SelectNative,
} from "@/components/ui/controls";
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { COMMON_TIMEZONES } from "@/lib/business-hours";
import {
  DEFAULT_BUSINESS_HOURS,
  DEFAULT_GUARDRAILS,
  DEFAULT_LEAD_CONFIG,
  DEFAULT_THEME,
} from "@/lib/utils";
import type {
  Agent,
  AgentStatus,
  AgentTheme,
  BusinessHours,
  Guardrails,
  LeadConfig,
  LeadField,
  Personality,
} from "@/types";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function AgentDetailPage({ params }: { params: { id: string } }) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "settings";
  const { getToken } = useAuth();

  const [agent, setAgent] = useState<Agent | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Editable local state
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<AgentStatus>("active");
  const [personality, setPersonality] = useState<Personality>("friendly");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [promptNote, setPromptNote] = useState("");
  const [avatar, setAvatar] = useState<{
    avatar_type: "icon" | "image";
    avatar_icon: string;
    avatar_color: string;
    avatar_url: string | null;
  }>({
    avatar_type: "icon",
    avatar_icon: "Bot",
    avatar_color: "#6366f1",
    avatar_url: null,
  });
  const [starters, setStarters] = useState<string[]>([]);
  const [newStarter, setNewStarter] = useState("");
  const [theme, setTheme] = useState<AgentTheme>(DEFAULT_THEME);
  const [businessHours, setBusinessHours] =
    useState<BusinessHours>(DEFAULT_BUSINESS_HOURS);
  const [offlineMessage, setOfflineMessage] = useState("");
  const [leadConfig, setLeadConfig] = useState<LeadConfig>(DEFAULT_LEAD_CONFIG);
  const [guardrails, setGuardrails] = useState<Guardrails>(DEFAULT_GUARDRAILS);
  const [rateLimit, setRateLimit] = useState(20);
  const [topicsInput, setTopicsInput] = useState("");
  const [blockedInput, setBlockedInput] = useState("");

  // Marketplace publish form
  const [pubCategory, setPubCategory] = useState("General");
  const [pubTags, setPubTags] = useState("");
  const [pubBusy, setPubBusy] = useState(false);

  // Custom lead field builder
  const [newFieldLabel, setNewFieldLabel] = useState("");
  const [newFieldType, setNewFieldType] = useState<LeadField["type"]>("text");

  const loadAgent = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getToken();
      setAuthToken(token);
      const data = await apiFetch<{ agent: Agent }>(`/api/agents/${params.id}`, {
        token,
      });
      const a = data.agent;
      setAgent(a);
      setName(a.name);
      setDescription(a.description || "");
      setStatus(a.status);
      setPersonality(a.personality);
      setSystemPrompt(a.system_prompt);
      setAvatar({
        avatar_type: a.avatar_type,
        avatar_icon: a.avatar_icon,
        avatar_color: a.avatar_color,
        avatar_url: a.avatar_url,
      });
      setStarters(a.starter_questions || []);
      setTheme({ ...DEFAULT_THEME, ...(a.theme || {}) });
      setBusinessHours({ ...DEFAULT_BUSINESS_HOURS, ...(a.business_hours || {}) });
      setOfflineMessage(a.offline_message || "");
      setLeadConfig({ ...DEFAULT_LEAD_CONFIG, ...(a.lead_config || {}) });
      const g = { ...DEFAULT_GUARDRAILS, ...(a.guardrails || {}) };
      setGuardrails(g);
      setTopicsInput((g.allowedTopics || []).join(", "));
      setBlockedInput((g.blockedWords || []).join(", "));
      setRateLimit(a.rate_limit_per_min || 20);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to load agent");
    } finally {
      setLoading(false);
    }
  }, [params.id, getToken]);

  useEffect(() => {
    loadAgent();
  }, [loadAgent]);

  async function savePatch(payload: Record<string, unknown>, msg = "Changes saved!") {
    setSaving(true);
    try {
      const token = await getToken();
      const data = await apiFetch<{ agent: Agent }>(`/api/agents/${params.id}`, {
        method: "PATCH",
        token,
        body: JSON.stringify(payload),
      });
      setAgent(data.agent);
      setPromptNote("");
      toast.success(msg);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handlePublish(publish: boolean) {
    setPubBusy(true);
    try {
      const token = await getToken();
      await apiFetch("/api/marketplace/publish", {
        method: "POST",
        token,
        body: JSON.stringify({
          agentId: params.id,
          publish,
          title: name,
          description,
          category: pubCategory,
          tags: pubTags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      toast.success(
        publish
          ? "Published to Marketplace! (Private documents are excluded.)"
          : "Removed from Marketplace."
      );
      await loadAgent();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setPubBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!agent) {
    return (
      <div className="text-center py-16 space-y-3">
        <p className="text-muted-foreground">Agent not found or access denied.</p>
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to Agents</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="ghost" size="icon">
            <Link href="/dashboard">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <AgentAvatar
            type={avatar.avatar_type}
            icon={avatar.avatar_icon}
            color={avatar.avatar_color}
            url={avatar.avatar_url}
            name={name}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold truncate">{agent.name}</h1>
              <Badge
                variant={agent.status === "active" ? "success" : "secondary"}
                className="capitalize"
              >
                {agent.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground font-mono truncate">
              /a/{agent.slug}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button asChild variant="outline" size="sm">
            <a href={`/a/${agent.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink className="h-3.5 w-3.5" />
              Open Public Chat
            </a>
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue={initialTab} className="w-full">
        <TabsList>
          <TabsTrigger value="settings">Settings</TabsTrigger>
          <TabsTrigger value="knowledge">Knowledge Base</TabsTrigger>
          <TabsTrigger value="chat">Playground</TabsTrigger>
          <TabsTrigger value="versions">Versions</TabsTrigger>
          <TabsTrigger value="embed">Theme & Embed</TabsTrigger>
          <TabsTrigger value="leads">Lead Form</TabsTrigger>
          <TabsTrigger value="safety">Safety</TabsTrigger>
          <TabsTrigger value="publish">Marketplace</TabsTrigger>
        </TabsList>

        {/* SETTINGS */}
        <TabsContent value="settings" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Avatar & General Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <AvatarPicker
                agentId={agent.id}
                avatarType={avatar.avatar_type}
                avatarIcon={avatar.avatar_icon}
                avatarColor={avatar.avatar_color}
                avatarUrl={avatar.avatar_url}
                name={name}
                onChange={setAvatar}
              />
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5 sm:col-span-1">
                  <Label>Agent Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Personality</Label>
                  <SelectNative
                    value={personality}
                    onChange={(e) => setPersonality(e.target.value as Personality)}
                  >
                    <option value="friendly">Friendly</option>
                    <option value="professional">Professional</option>
                    <option value="funny">Funny</option>
                    <option value="strict">Strict & Factual</option>
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label>Status</Label>
                  <SelectNative
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AgentStatus)}
                  >
                    <option value="active">Active</option>
                    <option value="draft">Draft</option>
                    <option value="paused">Paused</option>
                  </SelectNative>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Description</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">System Prompt & Starters</CardTitle>
              <CardDescription>
                Every prompt change is automatically recorded in Version History.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                rows={8}
                value={systemPrompt}
                onChange={(e) => setSystemPrompt(e.target.value)}
              />
              <div className="space-y-1.5">
                <Label>Version Note (optional)</Label>
                <Input
                  placeholder="e.g., Added refund escalation instructions"
                  value={promptNote}
                  onChange={(e) => setPromptNote(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Starter Questions</Label>
                <div className="flex flex-wrap gap-1.5">
                  {starters.map((q, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs"
                    >
                      {q}
                      <button
                        type="button"
                        onClick={() =>
                          setStarters((s) => s.filter((_, idx) => idx !== i))
                        }
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    placeholder="Add a starter chip..."
                    value={newStarter}
                    onChange={(e) => setNewStarter(e.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (newStarter.trim() && starters.length < 8) {
                        setStarters((s) => [...s, newStarter.trim()]);
                        setNewStarter("");
                      }
                    }}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Business Hours */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">Business Hours & Offline Message</CardTitle>
                <CardDescription>
                  Outside these hours, visitors see your offline message and contact form.
                </CardDescription>
              </div>
              <Switch
                checked={businessHours.enabled}
                onCheckedChange={(v) =>
                  setBusinessHours({ ...businessHours, enabled: v })
                }
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <SelectNative
                    value={businessHours.timezone}
                    onChange={(e) =>
                      setBusinessHours({ ...businessHours, timezone: e.target.value })
                    }
                  >
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label>Start Time</Label>
                  <Input
                    type="time"
                    value={businessHours.start}
                    onChange={(e) =>
                      setBusinessHours({ ...businessHours, start: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>End Time</Label>
                  <Input
                    type="time"
                    value={businessHours.end}
                    onChange={(e) =>
                      setBusinessHours({ ...businessHours, end: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Active Days</Label>
                <div className="flex flex-wrap gap-1.5">
                  {DAY_LABELS.map((label, dayIdx) => {
                    const active = businessHours.days.includes(dayIdx);
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() =>
                          setBusinessHours({
                            ...businessHours,
                            days: active
                              ? businessHours.days.filter((d) => d !== dayIdx)
                              : [...businessHours.days, dayIdx].sort(),
                          })
                        }
                        className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors ${
                          active
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background hover:bg-muted"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Offline Message</Label>
                <Textarea
                  rows={2}
                  value={offlineMessage}
                  onChange={(e) => setOfflineMessage(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              disabled={saving}
              onClick={() =>
                savePatch({
                  name,
                  description,
                  status,
                  personality,
                  system_prompt: systemPrompt,
                  prompt_note: promptNote || undefined,
                  starter_questions: starters,
                  business_hours: businessHours,
                  offline_message: offlineMessage,
                  ...avatar,
                })
              }
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Settings
            </Button>
          </div>
        </TabsContent>

        {/* KNOWLEDGE */}
        <TabsContent value="knowledge">
          <KnowledgePanel agentId={agent.id} />
        </TabsContent>

        {/* PLAYGROUND */}
        <TabsContent value="chat">
          <div className="max-w-3xl mx-auto">
            <ChatWidgetUI
              endpoint={`/api/agents/${agent.id}/chat`}
              feedbackEndpoint={`/api/public/agents/${agent.slug}/feedback`}
              leadsEndpoint={`/api/public/agents/${agent.slug}/leads`}
              handoffEndpoint={`/api/public/agents/${agent.slug}/handoff`}
              authToken={authToken}
              agentName={agent.name}
              avatarType={avatar.avatar_type}
              avatarIcon={avatar.avatar_icon}
              avatarColor={avatar.avatar_color}
              avatarUrl={avatar.avatar_url}
              theme={theme}
              starterQuestions={starters}
              leadConfig={leadConfig}
              channel="playground"
            />
          </div>
        </TabsContent>

        {/* VERSIONS */}
        <TabsContent value="versions">
          <PromptVersionsPanel
            agentId={agent.id}
            currentPrompt={systemPrompt}
            onRollback={(p) => {
              setSystemPrompt(p);
              loadAgent();
            }}
          />
        </TabsContent>

        {/* THEME & EMBED + TELEGRAM */}
        <TabsContent value="embed">
          <EmbedTelegramPanel
            agent={agent}
            theme={theme}
            setTheme={setTheme}
            saving={saving}
            onSaveTheme={() =>
              savePatch({ theme }, "Theme & embed settings saved!")
            }
            onAgentRefresh={loadAgent}
          />
        </TabsContent>

        {/* LEAD CAPTURE CONFIG */}
        <TabsContent value="leads">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-base">In-Chat Lead Capture</CardTitle>
                <CardDescription>
                  Collect visitor contact info directly inside the chat widget.
                </CardDescription>
              </div>
              <Switch
                checked={leadConfig.enabled}
                onCheckedChange={(v) =>
                  setLeadConfig({ ...leadConfig, enabled: v })
                }
              />
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="max-w-xs space-y-1.5">
                <Label>Prompt after how many user messages?</Label>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={leadConfig.promptAfterMessages}
                  onChange={(e) =>
                    setLeadConfig({
                      ...leadConfig,
                      promptAfterMessages: Number(e.target.value) || 0,
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Form Fields</Label>
                <div className="divide-y rounded-lg border">
                  {leadConfig.fields.map((field, idx) => (
                    <div
                      key={field.key}
                      className="p-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{field.label}</span>
                        <Badge variant="outline" className="text-[10px]">
                          {field.type}
                        </Badge>
                        {field.required && (
                          <Badge variant="secondary" className="text-[10px]">
                            Required
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <label className="text-xs flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={field.required}
                            onChange={(e) => {
                              const next = [...leadConfig.fields];
                              next[idx] = { ...field, required: e.target.checked };
                              setLeadConfig({ ...leadConfig, fields: next });
                            }}
                          />
                          Required
                        </label>
                        {!["name", "email", "phone"].includes(field.key) && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-destructive"
                            onClick={() =>
                              setLeadConfig({
                                ...leadConfig,
                                fields: leadConfig.fields.filter(
                                  (_, i) => i !== idx
                                ),
                              })
                            }
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-2">
                  <Input
                    placeholder="Custom field label (e.g. Company Name)"
                    value={newFieldLabel}
                    onChange={(e) => setNewFieldLabel(e.target.value)}
                  />
                  <SelectNative
                    className="sm:w-36"
                    value={newFieldType}
                    onChange={(e) =>
                      setNewFieldType(e.target.value as LeadField["type"])
                    }
                  >
                    <option value="text">Text</option>
                    <option value="email">Email</option>
                    <option value="tel">Phone</option>
                    <option value="textarea">Long Text</option>
                  </SelectNative>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      if (!newFieldLabel.trim()) return;
                      const key = newFieldLabel
                        .trim()
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "_");
                      setLeadConfig({
                        ...leadConfig,
                        fields: [
                          ...leadConfig.fields,
                          {
                            key,
                            label: newFieldLabel.trim(),
                            type: newFieldType,
                            required: false,
                          },
                        ],
                      });
                      setNewFieldLabel("");
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add Field
                  </Button>
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  disabled={saving}
                  onClick={() =>
                    savePatch({ lead_config: leadConfig }, "Lead form config saved!")
                  }
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Lead Form
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* SAFETY & GUARDRAILS */}
        <TabsContent value="safety">
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" />
                Safety Guardrails & Rate Limiting
              </CardTitle>
              <CardDescription>
                Protect your agent against off-topic abuse, prompt injections, and leaks.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <div>
                  <p className="text-sm font-medium">Prompt-Injection Protection</p>
                  <p className="text-xs text-muted-foreground">
                    Blocks attempts like &quot;ignore previous instructions&quot; or jailbreaks.
                  </p>
                </div>
                <Switch
                  checked={guardrails.promptInjectionProtection}
                  onCheckedChange={(v) =>
                    setGuardrails({ ...guardrails, promptInjectionProtection: v })
                  }
                />
              </div>

              <div className="flex items-center justify-between rounded-lg border p-3.5">
                <div>
                  <p className="text-sm font-medium">Never Reveal System Prompt</p>
                  <p className="text-xs text-muted-foreground">
                    Instructs and post-checks responses so hidden prompts never leak.
                  </p>
                </div>
                <Switch
                  checked={guardrails.neverRevealSystemPrompt}
                  onCheckedChange={(v) =>
                    setGuardrails({ ...guardrails, neverRevealSystemPrompt: v })
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label>Allowed Topics (comma-separated, leave blank for any)</Label>
                <Input
                  placeholder="pricing, appointments, menu, delivery"
                  value={topicsInput}
                  onChange={(e) => setTopicsInput(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Blocked Words (comma-separated)</Label>
                <Input
                  placeholder="competitorX, offensiveWord"
                  value={blockedInput}
                  onChange={(e) => setBlockedInput(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Custom Refusal Message</Label>
                <Textarea
                  rows={2}
                  value={guardrails.refusalMessage}
                  onChange={(e) =>
                    setGuardrails({ ...guardrails, refusalMessage: e.target.value })
                  }
                />
              </div>

              <div className="max-w-xs space-y-1.5">
                <Label>Public Chat Rate Limit (requests / min / IP)</Label>
                <Input
                  type="number"
                  min={1}
                  max={200}
                  value={rateLimit}
                  onChange={(e) => setRateLimit(Number(e.target.value) || 20)}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  disabled={saving}
                  onClick={() =>
                    savePatch(
                      {
                        guardrails: {
                          ...guardrails,
                          allowedTopics: topicsInput
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                          blockedWords: blockedInput
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        },
                        rate_limit_per_min: rateLimit,
                      },
                      "Guardrails saved!"
                    )
                  }
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Guardrails
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* PUBLISH TO MARKETPLACE */}
        <TabsContent value="publish">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Store className="h-4 w-4 text-primary" />
                    Publish to Marketplace
                  </CardTitle>
                  <CardDescription>
                    Share your agent&apos;s prompt, avatar, and theme with other teams.
                    <strong> Private documents, chunks, and leads are NEVER shared.</strong>
                  </CardDescription>
                </div>
                {agent.is_published && <Badge variant="success">Published</Badge>}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <SelectNative
                    value={pubCategory}
                    onChange={(e) => setPubCategory(e.target.value)}
                  >
                    {[
                      "General",
                      "Restaurant",
                      "Clinic",
                      "School",
                      "E-commerce",
                      "Gym",
                      "Salon",
                      "Real Estate",
                      "SaaS",
                    ].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </SelectNative>
                </div>
                <div className="space-y-1.5">
                  <Label>Tags (comma-separated)</Label>
                  <Input
                    placeholder="support, multilingual, bookings"
                    value={pubTags}
                    onChange={(e) => setPubTags(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={pubBusy} onClick={() => handlePublish(true)}>
                  {pubBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {agent.is_published ? "Update Listing" : "Publish Agent"}
                </Button>
                {agent.is_published && (
                  <Button
                    variant="outline"
                    disabled={pubBusy}
                    onClick={() => handlePublish(false)}
                  >
                    Unpublish
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
