import { getSupabaseAdmin } from "./supabase-admin";
import { detectLanguage, languageInstruction } from "./language";
import {
  buildGuardrailSystemClause,
  checkInputGuardrails,
  detectHandoffIntent,
  sanitizeOutputForPromptLeak,
} from "./guardrails";
import { isWithinBusinessHours } from "./business-hours";
import { retrieveAgentChunks } from "./rag";
import { generateChatResponse, streamChatResponse, type ChatTurn } from "./gemini";
import type { Agent, ChatChannel, Citation, Guardrails, LanguageCode } from "@/types";

const NO_CONTEXT_MARKER = "[[UNANSWERED]]";

function buildPersonalityHint(personality: string): string {
  switch (personality) {
    case "professional":
      return "Adopt a polished, clear, professional tone.";
    case "funny":
      return "Keep the tone warm, witty, and lighthearted while staying accurate.";
    case "strict":
      return "Be concise, direct, and strictly factual with zero fluff.";
    default:
      return "Be warm, approachable, and friendly.";
  }
}

export async function ensureConversation(opts: {
  conversationId?: string | null;
  agentId: string;
  workspaceId: string;
  channel: ChatChannel;
  visitorId?: string | null;
  language: LanguageCode;
}): Promise<string> {
  const db = getSupabaseAdmin();

  if (opts.conversationId) {
    const { data: existing } = await db
      .from("conversations")
      .select("id")
      .eq("id", opts.conversationId)
      .eq("agent_id", opts.agentId)
      .maybeSingle();
    if (existing) {
      await db
        .from("conversations")
        .update({ language: opts.language, updated_at: new Date().toISOString() })
        .eq("id", existing.id);
      return existing.id;
    }
  }

  const { data: created, error } = await db
    .from("conversations")
    .insert({
      agent_id: opts.agentId,
      workspace_id: opts.workspaceId,
      channel: opts.channel,
      visitor_id: opts.visitorId || null,
      language: opts.language,
    })
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Failed to create conversation.");
  }
  return created.id;
}

export async function loadConversationHistory(
  conversationId: string,
  limit = 10
): Promise<ChatTurn[]> {
  const db = getSupabaseAdmin();
  const { data } = await db
    .from("messages")
    .select("role, content")
    .eq("conversation_id", conversationId)
    .in("role", ["user", "assistant"])
    .order("created_at", { ascending: false })
    .limit(limit);

  if (!data) return [];
  return data
    .reverse()
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      content: m.content,
    }));
}

export async function runAgentChatSSE(opts: {
  agent: Agent;
  message: string;
  conversationId?: string | null;
  channel: ChatChannel;
  visitorId?: string | null;
}): Promise<ReadableStream<Uint8Array>> {
  const encoder = new TextEncoder();
  const startedAt = Date.now();
  const db = getSupabaseAdmin();
  const language = detectLanguage(opts.message);
  const guardrails: Guardrails = opts.agent.guardrails;

  const conversationId = await ensureConversation({
    conversationId: opts.conversationId,
    agentId: opts.agent.id,
    workspaceId: opts.agent.workspace_id,
    channel: opts.channel,
    visitorId: opts.visitorId,
    language,
  });

  // Save user message
  await db.from("messages").insert({
    conversation_id: conversationId,
    agent_id: opts.agent.id,
    role: "user",
    content: opts.message,
    language,
  });

  const sendEvent = (
    controller: ReadableStreamDefaultController<Uint8Array>,
    event: string,
    payload: unknown
  ) => {
    controller.enqueue(
      encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
    );
  };

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        sendEvent(controller, "meta", {
          conversationId,
          language,
          offline: false,
        });

        // 1. Check business hours (skip blocking inside playground so owners can test)
        if (
          opts.channel !== "playground" &&
          !isWithinBusinessHours(opts.agent.business_hours)
        ) {
          const reply =
            opts.agent.offline_message ||
            "We are currently outside business hours. Please leave your contact details and our team will reach out soon.";
          const { data: saved } = await db
            .from("messages")
            .insert({
              conversation_id: conversationId,
              agent_id: opts.agent.id,
              role: "assistant",
              content: reply,
              citations: [],
              language,
              response_time_ms: Date.now() - startedAt,
            })
            .select("id")
            .single();

          sendEvent(controller, "meta", {
            conversationId,
            language,
            offline: true,
            suggestLead: true,
          });
          sendEvent(controller, "token", { text: reply });
          sendEvent(controller, "done", {
            messageId: saved?.id || null,
            conversationId,
            citations: [],
            language,
            unanswered: false,
            suggestHandoff: false,
            suggestLead: true,
            offline: true,
          });
          controller.close();
          return;
        }

        // 2. Check input guardrails
        const guardrailCheck = checkInputGuardrails(opts.message, guardrails);
        if (guardrailCheck.blocked) {
          const reply = guardrailCheck.reply!;
          const { data: saved } = await db
            .from("messages")
            .insert({
              conversation_id: conversationId,
              agent_id: opts.agent.id,
              role: "assistant",
              content: reply,
              citations: [],
              language,
              response_time_ms: Date.now() - startedAt,
            })
            .select("id")
            .single();

          sendEvent(controller, "token", { text: reply });
          sendEvent(controller, "done", {
            messageId: saved?.id || null,
            conversationId,
            citations: [],
            language,
            unanswered: false,
            blocked: true,
            suggestHandoff: false,
          });
          controller.close();
          return;
        }

        // 3. Check explicit human handoff request
        const wantsHuman = detectHandoffIntent(opts.message);

        // 4. Retrieve RAG chunks strictly scoped to this agent
        const { count: readySourcesCount } = await db
          .from("knowledge_sources")
          .select("id", { count: "exact", head: true })
          .eq("agent_id", opts.agent.id)
          .eq("status", "ready");

        let citations: Citation[] = [];
        let contextBlock = "";
        let noRelevantKnowledge = false;

        const history = (await loadConversationHistory(conversationId, 10)).slice(0, -1);

        if ((readySourcesCount || 0) > 0) {
          const retrieved = await retrieveAgentChunks(opts.agent.id, opts.message, 6, 0.3);
          citations = retrieved.citations;
          if (retrieved.chunks.length === 0) {
            noRelevantKnowledge = true;
          } else {
            contextBlock = retrieved.chunks
              .map(
                (c, i) =>
                  `[Source ${i + 1}: ${c.source_title}${
                    c.page_number ? `, p.${c.page_number}` : ""
                  }]\n${c.content}`
              )
              .join("\n\n---\n\n");
          }
        } else {
          noRelevantKnowledge = true;
        }

        const fallbackReplyByLang: Record<LanguageCode, string> = {
          en: "I'm sorry, I don't have information about that in my knowledge base yet. Would you like me to connect you with a human team member?",
          hi: "माफ़ कीजिए, मेरे पास अभी अपने नॉलेज बेस में इस बारे में जानकारी नहीं है। क्या आप चाहेंगे कि मैं आपको हमारी टीम से जोड़ दूँ?",
          hinglish:
            "Maaf kijiye, mere knowledge base mein abhi is sawal ki jaankari nahi hai. Kya aap humari team ke kisi insaan se baat karna chahenge?",
        };

        // If no relevant chunks exist at all and user isn't just greeting or asking for a human
        const isGreeting =
          /^(hi|hello|hey|namaste|good\s+(morning|afternoon|evening)|thanks|thank\s+you|bye|ok|okay)\b[.!?\s]*$/i.test(
            opts.message.trim()
          );

        if (noRelevantKnowledge && !isGreeting && !wantsHuman) {
          const reply = fallbackReplyByLang[language];

          // Record in unanswered_questions
          await db.from("unanswered_questions").insert({
            agent_id: opts.agent.id,
            workspace_id: opts.agent.workspace_id,
            conversation_id: conversationId,
            question: opts.message.trim(),
            status: "open",
          });

          const { data: saved } = await db
            .from("messages")
            .insert({
              conversation_id: conversationId,
              agent_id: opts.agent.id,
              role: "assistant",
              content: reply,
              citations: [],
              language,
              response_time_ms: Date.now() - startedAt,
            })
            .select("id")
            .single();

          sendEvent(controller, "token", { text: reply });
          sendEvent(controller, "done", {
            messageId: saved?.id || null,
            conversationId,
            citations: [],
            language,
            unanswered: true,
            suggestHandoff: true,
          });
          controller.close();
          return;
        }

        // 5. Build grounded system prompt
        const guardrailClause = buildGuardrailSystemClause(guardrails);
        const systemInstruction = [
          opts.agent.system_prompt,
          buildPersonalityHint(opts.agent.personality),
          languageInstruction(language),
          guardrailClause,
          contextBlock
            ? `STRICT KNOWLEDGE BASE RULE:\nAnswer using ONLY the verified knowledge base excerpts below. Do not invent facts, prices, dates, or policies outside these excerpts.\nIf the excerpts do not answer the user's question, begin your reply with ${NO_CONTEXT_MARKER} followed by a polite apology saying you don't know and offering human support.\n\nKNOWLEDGE BASE:\n${contextBlock}`
            : `If the user is greeting you or asking for human support, respond politely and warmly. Otherwise, begin with ${NO_CONTEXT_MARKER} and politely say you don't have that information in your knowledge base yet.`,
        ]
          .filter(Boolean)
          .join("\n\n");

        const stream = await streamChatResponse({
          systemInstruction,
          history,
          userMessage: opts.message,
        });

        let fullText = "";
        let markerDetected = false;
        let markerDecided = false;
        let buffer = "";

        for await (const chunk of stream) {
          if (!markerDecided) {
            buffer += chunk;
            const trimmed = buffer.trimStart();
            if (!trimmed) {
              continue;
            }
            if (trimmed.startsWith(NO_CONTEXT_MARKER)) {
              markerDecided = true;
              markerDetected = true;
              const cleaned = trimmed.slice(NO_CONTEXT_MARKER.length).trimStart();
              fullText = cleaned;
              buffer = "";
              if (cleaned) sendEvent(controller, "token", { text: cleaned });
              continue;
            }
            if (
              trimmed.length < NO_CONTEXT_MARKER.length &&
              NO_CONTEXT_MARKER.startsWith(trimmed)
            ) {
              // Could still be a partial prefix of NO_CONTEXT_MARKER; wait for more text
              continue;
            }
            markerDecided = true;
            fullText += buffer;
            sendEvent(controller, "token", { text: buffer });
            buffer = "";
          } else {
            fullText += chunk;
            sendEvent(controller, "token", { text: chunk });
          }
        }

        if (buffer) {
          const trimmed = buffer.trimStart();
          if (!markerDecided && trimmed.startsWith(NO_CONTEXT_MARKER)) {
            markerDetected = true;
            const cleaned = trimmed.slice(NO_CONTEXT_MARKER.length).trimStart();
            fullText = cleaned || fallbackReplyByLang[language];
            sendEvent(controller, "token", { text: fullText });
          } else {
            fullText += buffer;
            sendEvent(controller, "token", { text: buffer });
          }
        }

        const safeText = sanitizeOutputForPromptLeak(
          fullText.trim() || fallbackReplyByLang[language],
          opts.agent.system_prompt,
          guardrails
        );

        const finalCitations = markerDetected ? [] : citations;
        if (markerDetected && !isGreeting) {
          await db.from("unanswered_questions").insert({
            agent_id: opts.agent.id,
            workspace_id: opts.agent.workspace_id,
            conversation_id: conversationId,
            question: opts.message.trim(),
            status: "open",
          });
        }

        const { data: saved } = await db
          .from("messages")
          .insert({
            conversation_id: conversationId,
            agent_id: opts.agent.id,
            role: "assistant",
            content: safeText,
            citations: finalCitations,
            language,
            response_time_ms: Date.now() - startedAt,
          })
          .select("id")
          .single();

        sendEvent(controller, "done", {
          messageId: saved?.id || null,
          conversationId,
          citations: finalCitations,
          language,
          unanswered: markerDetected,
          suggestHandoff: wantsHuman || markerDetected,
        });
        controller.close();
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Failed to generate response.";
        sendEvent(controller, "error", {
          error: msg,
          code: (err as { name?: string })?.name === "ConfigError" ? "MISSING_CONFIG" : "CHAT_ERROR",
          missing: (err as { missing?: string[] })?.missing,
        });
        controller.close();
      }
    },
  });
}

// Non-streaming helper used by Telegram webhook
export async function runAgentChatOnce(opts: {
  agent: Agent;
  message: string;
  conversationId?: string | null;
  channel: ChatChannel;
  visitorId?: string | null;
}): Promise<{ reply: string; conversationId: string; citations: Citation[] }> {
  const startedAt = Date.now();
  const db = getSupabaseAdmin();
  const language = detectLanguage(opts.message);

  const conversationId = await ensureConversation({
    conversationId: opts.conversationId,
    agentId: opts.agent.id,
    workspaceId: opts.agent.workspace_id,
    channel: opts.channel,
    visitorId: opts.visitorId,
    language,
  });

  await db.from("messages").insert({
    conversation_id: conversationId,
    agent_id: opts.agent.id,
    role: "user",
    content: opts.message,
    language,
  });

  const guardCheck = checkInputGuardrails(opts.message, opts.agent.guardrails);
  if (guardCheck.blocked) {
    await db.from("messages").insert({
      conversation_id: conversationId,
      agent_id: opts.agent.id,
      role: "assistant",
      content: guardCheck.reply!,
      language,
      response_time_ms: Date.now() - startedAt,
    });
    return { reply: guardCheck.reply!, conversationId, citations: [] };
  }

  const retrieved = await retrieveAgentChunks(opts.agent.id, opts.message, 5, 0.3);
  const contextBlock = retrieved.chunks
    .map(
      (c, i) =>
        `[Source ${i + 1}: ${c.source_title}${
          c.page_number ? `, p.${c.page_number}` : ""
        }]\n${c.content}`
    )
    .join("\n\n---\n\n");

  const systemInstruction = [
    opts.agent.system_prompt,
    buildPersonalityHint(opts.agent.personality),
    languageInstruction(language),
    buildGuardrailSystemClause(opts.agent.guardrails),
    contextBlock
      ? `Answer using ONLY this knowledge base:\n${contextBlock}\nIf the answer isn't there, politely say you don't know.`
      : "If the user is not greeting you, politely say you don't have that information in your knowledge base yet.",
  ].join("\n\n");

  const history = (await loadConversationHistory(conversationId, 8)).slice(0, -1);
  const raw = await generateChatResponse({
    systemInstruction,
    history,
    userMessage: opts.message,
  });

  const reply = sanitizeOutputForPromptLeak(
    raw.trim(),
    opts.agent.system_prompt,
    opts.agent.guardrails
  );

  await db.from("messages").insert({
    conversation_id: conversationId,
    agent_id: opts.agent.id,
    role: "assistant",
    content: reply,
    citations: retrieved.citations,
    language,
    response_time_ms: Date.now() - startedAt,
  });

  return { reply, conversationId, citations: retrieved.citations };
}
