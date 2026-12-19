"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Send,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  FileText,
  HeadphonesIcon,
  Loader2,
  CheckCircle2,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { AgentAvatar } from "./agent-avatar";
import { Button } from "./ui/button";
import { Input, Label } from "./ui/input";
import { Badge } from "./ui/card";
import type {
  AgentTheme,
  Citation,
  LanguageCode,
  LeadConfig,
} from "@/types";
import { cn } from "@/lib/utils";
import { languageLabel } from "@/lib/language";

interface UiMessage {
  id: string;
  serverId?: string | null;
  role: "user" | "assistant";
  content: string;
  citations?: Citation[];
  language?: LanguageCode;
  feedback?: "up" | "down" | null;
  unanswered?: boolean;
  suggestHandoff?: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function ChatWidgetUI({
  endpoint,
  feedbackEndpoint,
  leadsEndpoint,
  handoffEndpoint,
  authToken,
  agentName,
  avatarType = "icon",
  avatarIcon = "Bot",
  avatarColor = "#6366f1",
  avatarUrl,
  theme,
  starterQuestions = [],
  leadConfig,
  channel = "public",
  compact = false,
  isOfflineInitially = false,
  offlineMessage,
}: {
  endpoint: string;
  feedbackEndpoint?: string;
  leadsEndpoint?: string;
  handoffEndpoint?: string;
  authToken?: string | null;
  agentName: string;
  avatarType?: "icon" | "image";
  avatarIcon?: string;
  avatarColor?: string;
  avatarUrl?: string | null;
  theme: AgentTheme;
  starterQuestions?: string[];
  leadConfig?: LeadConfig;
  channel?: "playground" | "public" | "widget";
  compact?: boolean;
  isOfflineInitially?: boolean;
  offlineMessage?: string;
}) {
  const [messages, setMessages] = useState<UiMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      content: isOfflineInitially && offlineMessage
        ? offlineMessage
        : theme.welcomeMessage || "Hi! How can I help you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [detectedLang, setDetectedLang] = useState<LanguageCode>("en");

  // Voice controls
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  // Feedback comment box
  const [commentTarget, setCommentTarget] = useState<string | null>(null);
  const [commentText, setCommentText] = useState("");

  // Lead capture inline form
  const [showLeadForm, setShowLeadForm] = useState(isOfflineInitially && Boolean(leadConfig?.enabled));
  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [leadValues, setLeadValues] = useState<Record<string, string>>({});
  const [leadBusy, setLeadBusy] = useState(false);

  // Human handoff modal/inline card
  const [showHandoff, setShowHandoff] = useState(false);
  const [handoffContact, setHandoffContact] = useState("");
  const [handoffReason, setHandoffReason] = useState("Requested human assistance");
  const [handoffBusy, setHandoffBusy] = useState(false);
  const [handoffDone, setHandoffDone] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, showLeadForm, showHandoff]);

  function speak(text: string, lang: LanguageCode) {
    if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "hi" ? "hi-IN" : "en-IN";
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore synthesis errors
    }
  }

  function toggleVoiceInput() {
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      toast.error("Speech-to-text is not supported in this browser.");
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const rec = new Rec();
    rec.lang = detectedLang === "hi" ? "hi-IN" : "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || "";
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function clearChat() {
    setConversationId(null);
    setLeadSubmitted(false);
    setShowLeadForm(false);
    setHandoffDone(false);
    setShowHandoff(false);
    setMessages([
      {
        id: "welcome-" + Date.now(),
        role: "assistant",
        content: theme.welcomeMessage || "Hi! How can I help you today?",
      },
    ]);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  async function sendMessage(textOverride?: string) {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    setInput("");
    setSending(true);

    const userMsgId = "u-" + Date.now();
    const botMsgId = "b-" + (Date.now() + 1);

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: text },
      { id: botMsgId, role: "assistant", content: "" },
    ]);

    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (authToken) headers["Authorization"] = `Bearer ${authToken}`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: text,
          conversationId,
          channel,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Request failed (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("Streaming not available.");

      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let finalLang: LanguageCode = "en";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() || "";

        for (const frame of frames) {
          const eventMatch = frame.match(/^event:\s*(.+)$/m);
          const dataMatch = frame.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const eventName = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1]);

          if (eventName === "meta") {
            if (payload.conversationId) setConversationId(payload.conversationId);
            if (payload.language) {
              finalLang = payload.language;
              setDetectedLang(payload.language);
            }
            if (payload.suggestLead && leadConfig?.enabled && !leadSubmitted) {
              setShowLeadForm(true);
            }
          } else if (eventName === "token") {
            accumulated += payload.text || "";
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botMsgId ? { ...m, content: accumulated } : m
              )
            );
          } else if (eventName === "done") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === botMsgId
                  ? {
                      ...m,
                      serverId: payload.messageId,
                      citations: payload.citations || [],
                      language: payload.language || finalLang,
                      unanswered: Boolean(payload.unanswered),
                      suggestHandoff: Boolean(payload.suggestHandoff),
                    }
                  : m
              )
            );
            speak(accumulated, payload.language || finalLang);

            // Auto-prompt lead form after configured user messages
            const userCount = messages.filter((m) => m.role === "user").length + 1;
            if (
              leadConfig?.enabled &&
              !leadSubmitted &&
              (payload.suggestLead || userCount === (leadConfig.promptAfterMessages || 2))
            ) {
              setShowLeadForm(true);
            }
          } else if (eventName === "error") {
            throw new Error(payload.error || "Chat error");
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get response.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === botMsgId
            ? {
                ...m,
                content: `⚠️ ${msg}`,
              }
            : m
        )
      );
      toast.error(msg);
    } finally {
      setSending(false);
    }
  }

  async function submitFeedback(
    msg: UiMessage,
    rating: "up" | "down",
    comment?: string
  ) {
    if (!feedbackEndpoint || !msg.serverId) {
      toast.info("Feedback saved locally (send another message to persist).");
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedback: rating } : m))
      );
      return;
    }
    try {
      await fetch(feedbackEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messageId: msg.serverId,
          conversationId,
          rating,
          comment: comment?.trim() || undefined,
        }),
      });
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, feedback: rating } : m))
      );
      setCommentTarget(null);
      setCommentText("");
      toast.success("Thanks for your feedback!");
    } catch {
      toast.error("Failed to save feedback.");
    }
  }

  async function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!leadsEndpoint) return;
    setLeadBusy(true);
    try {
      const customFields: Record<string, string> = {};
      for (const [k, v] of Object.entries(leadValues)) {
        if (!["name", "email", "phone"].includes(k) && v.trim()) {
          customFields[k] = v.trim();
        }
      }
      const res = await fetch(leadsEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          name: leadValues.name || undefined,
          email: leadValues.email || undefined,
          phone: leadValues.phone || undefined,
          customFields,
          channel,
        }),
      });
      if (!res.ok) throw new Error("Failed to submit contact details");
      setLeadSubmitted(true);
      setShowLeadForm(false);
      toast.success("Details submitted! Our team will reach out soon.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save details");
    } finally {
      setLeadBusy(false);
    }
  }

  async function submitHandoff(e: React.FormEvent) {
    e.preventDefault();
    if (!handoffEndpoint) return;
    setHandoffBusy(true);
    try {
      const res = await fetch(handoffEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          reason: handoffReason,
          visitorContact: handoffContact.trim() || undefined,
          transcript: messages
            .filter((m) => m.id !== "welcome")
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Handoff failed");
      setHandoffDone(true);
      setShowHandoff(false);
      toast.success(
        data.emailSent
          ? "Human handoff requested and emailed to the team!"
          : "Handoff request saved in the dashboard!"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not request handoff");
    } finally {
      setHandoffBusy(false);
    }
  }

  const userSentAny = messages.some((m) => m.role === "user");

  return (
    <div
      className={cn(
        "flex flex-col rounded-xl border shadow-sm overflow-hidden",
        compact ? "h-[520px]" : "h-[600px]"
      )}
      style={{ backgroundColor: theme.backgroundColor || "#ffffff" }}
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-4 py-3 text-white shrink-0"
        style={{ backgroundColor: theme.primaryColor || "#6366f1" }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AgentAvatar
            type={avatarType}
            icon={avatarIcon}
            color="rgba(255,255,255,0.22)"
            url={avatarUrl}
            name={agentName}
            size="sm"
          />
          <div className="min-w-0">
            <p className="font-semibold text-sm truncate">{agentName}</p>
            <p className="text-[11px] opacity-85 flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 inline-block" />
              {isOfflineInitially ? "Offline" : "Online"} • {languageLabel(detectedLang)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            title={ttsEnabled ? "Mute voice replies" : "Read replies aloud"}
            onClick={() => {
              setTtsEnabled((v) => !v);
              if (typeof window !== "undefined" && "speechSynthesis" in window) {
                window.speechSynthesis.cancel();
              }
            }}
            className="rounded-lg p-1.5 hover:bg-white/20 transition-colors"
          >
            {ttsEnabled ? (
              <Volume2 className="h-4 w-4" />
            ) : (
              <VolumeX className="h-4 w-4" />
            )}
          </button>
          {handoffEndpoint && (
            <button
              type="button"
              title="Talk to a human"
              onClick={() => setShowHandoff((v) => !v)}
              className="rounded-lg p-1.5 hover:bg-white/20 transition-colors"
            >
              <HeadphonesIcon className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            title="Clear chat"
            onClick={clearChat}
            className="rounded-lg p-1.5 hover:bg-white/20 transition-colors"
          >
            <RotateCcw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={cn(
              "flex flex-col gap-1",
              msg.role === "user" ? "items-end" : "items-start"
            )}
          >
            <div
              className="max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm whitespace-pre-wrap leading-relaxed shadow-sm"
              style={
                msg.role === "user"
                  ? {
                      backgroundColor: theme.userBubbleColor || theme.primaryColor,
                      color: "#ffffff",
                    }
                  : {
                      backgroundColor: theme.botBubbleColor || "#f1f5f9",
                      color: theme.textColor || "#0f172a",
                    }
              }
            >
              {msg.content || (
                <span className="inline-flex items-center gap-1.5 opacity-70">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Thinking...
                </span>
              )}
            </div>

            {/* Source Citations */}
            {msg.role === "assistant" && msg.citations && msg.citations.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-w-[85%] pt-0.5">
                {msg.citations.map((c, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center gap-1 rounded-md border bg-white/90 px-2 py-0.5 text-[11px] text-slate-700"
                    title={c.excerpt || c.title}
                  >
                    <FileText className="h-3 w-3 text-indigo-500" />
                    {c.title}
                    {c.pageNumber ? ` (p.${c.pageNumber})` : ""}
                  </span>
                ))}
              </div>
            )}

            {/* Feedback + Language + Handoff actions */}
            {msg.role === "assistant" && msg.id !== "welcome" && !msg.id.startsWith("welcome-") && msg.content && (
              <div className="flex items-center gap-1.5 pl-1">
                <button
                  type="button"
                  onClick={() => submitFeedback(msg, "up")}
                  className={cn(
                    "p-1 rounded hover:bg-black/5 transition-colors",
                    msg.feedback === "up" ? "text-emerald-600" : "text-slate-400"
                  )}
                  title="Helpful"
                >
                  <ThumbsUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCommentTarget(commentTarget === msg.id ? null : msg.id);
                  }}
                  className={cn(
                    "p-1 rounded hover:bg-black/5 transition-colors",
                    msg.feedback === "down" ? "text-red-500" : "text-slate-400"
                  )}
                  title="Not helpful"
                >
                  <ThumbsDown className="h-3.5 w-3.5" />
                </button>
                {msg.language && (
                  <Badge variant="outline" className="text-[10px] py-0 px-1.5 text-slate-500 border-slate-300">
                    {languageLabel(msg.language)}
                  </Badge>
                )}
                {msg.suggestHandoff && handoffEndpoint && !handoffDone && (
                  <button
                    type="button"
                    onClick={() => setShowHandoff(true)}
                    className="text-[11px] font-medium text-indigo-600 hover:underline flex items-center gap-1 ml-1"
                  >
                    <HeadphonesIcon className="h-3 w-3" />
                    Talk to human
                  </button>
                )}
              </div>
            )}

            {/* Optional negative feedback comment */}
            {commentTarget === msg.id && (
              <div className="flex items-center gap-1.5 max-w-[85%] pt-1">
                <Input
                  placeholder="Optional: what went wrong?"
                  className="h-7 text-xs bg-white text-slate-900"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                />
                <Button
                  size="sm"
                  className="h-7 text-xs"
                  onClick={() => submitFeedback(msg, "down", commentText)}
                >
                  Send
                </Button>
              </div>
            )}
          </div>
        ))}

        {/* Starter chips before first message */}
        {!userSentAny && starterQuestions.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-2">
            {starterQuestions.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendMessage(q)}
                className="rounded-full border px-3 py-1.5 text-xs font-medium bg-white/90 text-slate-700 hover:bg-slate-100 transition-colors text-left"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Lead Capture Form inside chat */}
        {showLeadForm && leadConfig?.enabled && leadsEndpoint && !leadSubmitted && (
          <form
            onSubmit={submitLead}
            className="rounded-xl border bg-white p-3.5 shadow-sm space-y-2.5 text-slate-900"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold flex items-center gap-1.5">
                <UserPlus className="h-3.5 w-3.5 text-indigo-600" />
                Leave your contact details
              </p>
              <button
                type="button"
                onClick={() => setShowLeadForm(false)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Dismiss
              </button>
            </div>
            <div className="grid gap-2">
              {leadConfig.fields.map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label className="text-[11px] text-slate-700">
                    {field.label} {field.required ? "*" : ""}
                  </Label>
                  <Input
                    type={field.type === "textarea" ? "text" : field.type}
                    required={field.required}
                    className="h-8 text-xs bg-white text-slate-900"
                    value={leadValues[field.key] || ""}
                    onChange={(e) =>
                      setLeadValues((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
            <Button
              type="submit"
              size="sm"
              className="w-full h-8 text-xs"
              style={{ backgroundColor: theme.primaryColor }}
              disabled={leadBusy}
            >
              {leadBusy && <Loader2 className="h-3 w-3 animate-spin" />}
              Submit Contact Info
            </Button>
          </form>
        )}

        {leadSubmitted && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Thanks! Your contact details have been saved.
          </div>
        )}

        {/* Human Handoff Form */}
        {showHandoff && handoffEndpoint && !handoffDone && (
          <form
            onSubmit={submitHandoff}
            className="rounded-xl border bg-white p-3.5 shadow-sm space-y-2.5 text-slate-900"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold flex items-center gap-1.5">
                <HeadphonesIcon className="h-3.5 w-3.5 text-indigo-600" />
                Connect with a human
              </p>
              <button
                type="button"
                onClick={() => setShowHandoff(false)}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Close
              </button>
            </div>
            <Input
              placeholder="Your email or phone number"
              className="h-8 text-xs bg-white text-slate-900"
              value={handoffContact}
              onChange={(e) => setHandoffContact(e.target.value)}
              required
            />
            <Input
              placeholder="Brief reason (optional)"
              className="h-8 text-xs bg-white text-slate-900"
              value={handoffReason}
              onChange={(e) => setHandoffReason(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              className="w-full h-8 text-xs"
              disabled={handoffBusy}
            >
              {handoffBusy && <Loader2 className="h-3 w-3 animate-spin" />}
              Request Human Support
            </Button>
          </form>
        )}

        {handoffDone && (
          <div className="rounded-lg bg-indigo-50 border border-indigo-200 px-3 py-2 text-xs text-indigo-800 flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Our team has received your conversation transcript and will follow up shortly.
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="border-t bg-white/95 p-3 flex items-center gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={toggleVoiceInput}
          title={listening ? "Stop listening" : "Voice input"}
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors",
            listening
              ? "bg-red-500 text-white border-red-500 animate-pulse"
              : "bg-slate-50 text-slate-600 hover:bg-slate-100 border-slate-200"
          )}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message in English, Hindi, or Hinglish..."
          disabled={sending}
          className="flex-1 h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <Button
          type="submit"
          size="icon"
          disabled={sending || !input.trim()}
          style={{ backgroundColor: theme.primaryColor || "#6366f1" }}
          className="shrink-0 text-white"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>
    </div>
  );
}
