"use client";

import React, { useState } from "react";
import {
  Copy,
  Check,
  ExternalLink,
  Code2,
  Send,
  Loader2,
  Unlink,
  CheckCircle2,
  Globe,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "./auth-provider";
import { apiFetch } from "@/lib/api-client";
import { AgentAvatar } from "./agent-avatar";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { SelectNative } from "./ui/controls";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card";
import { getAppUrl } from "@/lib/utils";
import type { Agent, AgentTheme } from "@/types";

export function EmbedTelegramPanel({
  agent,
  theme,
  setTheme,
  onSaveTheme,
  saving,
  onAgentRefresh,
}: {
  agent: Agent;
  theme: AgentTheme;
  setTheme: (next: AgentTheme) => void;
  onSaveTheme: () => Promise<void>;
  saving: boolean;
  onAgentRefresh: () => Promise<void>;
}) {
  const { getToken } = useAuth();
  const [copied, setCopied] = useState<string | null>(null);
  const [domainsText, setDomainsText] = useState(
    (theme.allowedDomains || []).join("\n")
  );
  const [botToken, setBotToken] = useState("");
  const [tgBusy, setTgBusy] = useState(false);

  const origin = getAppUrl();
  const publicUrl = `${origin}/a/${agent.slug}`;
  const scriptTag = `<script src="${origin}/api/widget/${agent.slug}/script" async></script>`;

  function copyText(text: string, key: string) {
    navigator.clipboard?.writeText(text);
    setCopied(key);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopied(null), 1800);
  }

  async function connectTelegram(e: React.FormEvent) {
    e.preventDefault();
    if (!botToken.trim()) return;
    setTgBusy(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{
        botUsername: string;
        webhookRegistered: boolean;
        note?: string;
      }>(`/api/agents/${agent.id}/telegram`, {
        method: "POST",
        token,
        body: JSON.stringify({ botToken: botToken.trim() }),
      });
      toast.success(
        res.webhookRegistered
          ? `Connected @${res.botUsername} with live webhook!`
          : `Saved @${res.botUsername}. ${res.note || ""}`
      );
      setBotToken("");
      await onAgentRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Telegram connect failed");
    } finally {
      setTgBusy(false);
    }
  }

  async function disconnectTelegram() {
    if (!window.confirm("Disconnect this Telegram bot?")) return;
    setTgBusy(true);
    try {
      const token = await getToken();
      await apiFetch(`/api/agents/${agent.id}/telegram`, {
        method: "DELETE",
        token,
      });
      toast.success("Telegram bot disconnected.");
      await onAgentRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Disconnect failed");
    } finally {
      setTgBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Public Link & Embed Snippet */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Globe className="h-4 w-4 text-primary" />
              Public Share Link
            </CardTitle>
            <CardDescription>
              Share a standalone, mobile-ready full-page chat link anywhere.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={publicUrl} className="font-mono text-xs" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyText(publicUrl, "link")}
                title="Copy link"
              >
                {copied === "link" ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
              <Button asChild variant="outline" size="icon" title="Open public chat">
                <a href={publicUrl} target="_blank" rel="noreferrer">
                  <ExternalLink className="h-4 w-4" />
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Code2 className="h-4 w-4 text-primary" />
              Website Embed Widget
            </CardTitle>
            <CardDescription>
              Paste this single script tag before &lt;/body&gt;. Fully CSS-isolated via
              Shadow DOM + iframe.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={scriptTag} className="font-mono text-xs" />
              <Button
                variant="outline"
                size="icon"
                onClick={() => copyText(scriptTag, "script")}
                title="Copy embed code"
              >
                {copied === "script" ? (
                  <Check className="h-4 w-4 text-emerald-500" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Theme Editor + Live Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Widget Theme Editor</CardTitle>
            <CardDescription>
              Customize colors, welcome message, bubble position, and allowed domains.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Primary / Header Color</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    className="h-9 w-11 rounded border cursor-pointer"
                    value={theme.primaryColor}
                    onChange={(e) =>
                      setTheme({ ...theme, primaryColor: e.target.value })
                    }
                  />
                  <Input
                    value={theme.primaryColor}
                    onChange={(e) =>
                      setTheme({ ...theme, primaryColor: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>User Bubble Color</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    className="h-9 w-11 rounded border cursor-pointer"
                    value={theme.userBubbleColor}
                    onChange={(e) =>
                      setTheme({ ...theme, userBubbleColor: e.target.value })
                    }
                  />
                  <Input
                    value={theme.userBubbleColor}
                    onChange={(e) =>
                      setTheme({ ...theme, userBubbleColor: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Bot Bubble Color</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    className="h-9 w-11 rounded border cursor-pointer"
                    value={theme.botBubbleColor}
                    onChange={(e) =>
                      setTheme({ ...theme, botBubbleColor: e.target.value })
                    }
                  />
                  <Input
                    value={theme.botBubbleColor}
                    onChange={(e) =>
                      setTheme({ ...theme, botBubbleColor: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>Chat Background</Label>
                <div className="flex gap-2">
                  <input
                    type="color"
                    className="h-9 w-11 rounded border cursor-pointer"
                    value={theme.backgroundColor}
                    onChange={(e) =>
                      setTheme({ ...theme, backgroundColor: e.target.value })
                    }
                  />
                  <Input
                    value={theme.backgroundColor}
                    onChange={(e) =>
                      setTheme({ ...theme, backgroundColor: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Bubble Position</Label>
                <SelectNative
                  value={theme.bubblePosition}
                  onChange={(e) =>
                    setTheme({
                      ...theme,
                      bubblePosition: e.target.value as "bottom-right" | "bottom-left",
                    })
                  }
                >
                  <option value="bottom-right">Bottom Right</option>
                  <option value="bottom-left">Bottom Left</option>
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label>Launcher Button Label</Label>
                <Input
                  value={theme.launcherLabel}
                  onChange={(e) =>
                    setTheme({ ...theme, launcherLabel: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Welcome Message</Label>
              <Input
                value={theme.welcomeMessage}
                onChange={(e) =>
                  setTheme({ ...theme, welcomeMessage: e.target.value })
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label>Allowed Domains (one per line, leave blank for all)</Label>
              <textarea
                rows={3}
                className="flex w-full rounded-lg border border-input bg-background px-3 py-2 text-xs font-mono"
                placeholder={"example.com\nshop.example.com"}
                value={domainsText}
                onChange={(e) => {
                  setDomainsText(e.target.value);
                  setTheme({
                    ...theme,
                    allowedDomains: e.target.value
                      .split(/\r?\n/)
                      .map((s) => s.trim())
                      .filter(Boolean),
                  });
                }}
              />
            </div>

            <Button onClick={onSaveTheme} disabled={saving} className="w-full">
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Theme & Embed Settings
            </Button>
          </CardContent>
        </Card>

        {/* Live Widget Preview */}
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Live Widget Preview</CardTitle>
            <CardDescription>
              See how your floating bubble and chat card look on a website.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="relative rounded-xl border bg-slate-100 dark:bg-slate-900 p-5 h-[430px] overflow-hidden">
              <div className="space-y-2 opacity-40">
                <div className="h-4 w-32 rounded bg-slate-300 dark:bg-slate-700" />
                <div className="h-3 w-full rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3 w-4/5 rounded bg-slate-200 dark:bg-slate-800" />
              </div>

              <div
                className={`absolute bottom-16 ${
                  theme.bubblePosition === "bottom-left" ? "left-4" : "right-4"
                } w-[300px] max-w-[calc(100%-2rem)] rounded-2xl border shadow-xl overflow-hidden`}
                style={{ backgroundColor: theme.backgroundColor }}
              >
                <div
                  className="px-3.5 py-2.5 text-white flex items-center gap-2"
                  style={{ backgroundColor: theme.primaryColor }}
                >
                  <AgentAvatar
                    type={agent.avatar_type}
                    icon={agent.avatar_icon}
                    color="rgba(255,255,255,0.2)"
                    url={agent.avatar_url}
                    size="xs"
                  />
                  <span className="text-xs font-semibold truncate">{agent.name}</span>
                </div>
                <div className="p-3 space-y-2.5 text-xs">
                  <div
                    className="rounded-xl px-3 py-2 max-w-[85%]"
                    style={{
                      backgroundColor: theme.botBubbleColor,
                      color: theme.textColor,
                    }}
                  >
                    {theme.welcomeMessage}
                  </div>
                  <div className="flex justify-end">
                    <div
                      className="rounded-xl px-3 py-2 text-white max-w-[80%]"
                      style={{ backgroundColor: theme.userBubbleColor }}
                    >
                      What are your timings?
                    </div>
                  </div>
                  {agent.starter_questions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {agent.starter_questions.slice(0, 2).map((q) => (
                        <span
                          key={q}
                          className="rounded-full border px-2 py-0.5 text-[10px] bg-white/90 text-slate-700"
                        >
                          {q}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div
                className={`absolute bottom-3 ${
                  theme.bubblePosition === "bottom-left" ? "left-4" : "right-4"
                } flex items-center gap-1.5 rounded-full px-3.5 py-2 text-white text-xs font-semibold shadow-lg`}
                style={{ backgroundColor: theme.primaryColor }}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                {theme.launcherLabel || "Chat with us"}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Telegram Bot Integration */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Send className="h-4 w-4 text-sky-500" />
                Telegram Bot Integration
              </CardTitle>
              <CardDescription>
                Connect a Telegram bot so customers can chat with {agent.name} directly in
                Telegram.
              </CardDescription>
            </div>
            {agent.telegram_bot_username && (
              <Badge variant="success" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />@{agent.telegram_bot_username}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <ol className="list-decimal list-inside space-y-1 text-xs text-muted-foreground bg-muted/50 rounded-lg p-3.5">
            <li>
              Open Telegram and search for <strong>@BotFather</strong>.
            </li>
            <li>
              Send <code>/newbot</code>, choose a name and username ending in <code>bot</code>.
            </li>
            <li>Copy the HTTP API bot token @BotFather gives you.</li>
            <li>
              Paste it below and click <strong>Connect & Register Webhook</strong>. (Tokens
              are encrypted with AES-256-GCM using <code>ENCRYPTION_SECRET</code>.)
            </li>
          </ol>

          {agent.telegram_bot_username ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
              <div className="text-sm">
                Connected to{" "}
                <a
                  href={`https://t.me/${agent.telegram_bot_username}`}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-primary hover:underline"
                >
                  @{agent.telegram_bot_username}
                </a>
                <p className="text-xs text-muted-foreground font-mono mt-0.5">
                  Webhook: {origin}/api/telegram/webhook/{agent.id}
                </p>
              </div>
              <Button
                variant="destructive"
                size="sm"
                disabled={tgBusy}
                onClick={disconnectTelegram}
              >
                {tgBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Unlink className="h-3.5 w-3.5" />
                )}
                Disconnect
              </Button>
            </div>
          ) : (
            <form onSubmit={connectTelegram} className="flex flex-col sm:flex-row gap-2">
              <Input
                type="password"
                placeholder="Paste Telegram bot token (e.g. 123456:ABC-DEF...)"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                required
              />
              <Button type="submit" disabled={tgBusy || !botToken.trim()}>
                {tgBusy && <Loader2 className="h-4 w-4 animate-spin" />}
                Connect & Register Webhook
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
