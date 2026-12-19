import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { decryptSecret } from "@/lib/crypto";
import { runAgentChatOnce } from "@/lib/chat-engine";
import { checkRateLimit } from "@/lib/rate-limit";
import type { Agent } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  { params }: { params: { agentId: string } }
) {
  try {
    const db = getSupabaseAdmin();
    const { data: agent } = await db
      .from("agents")
      .select("*")
      .eq("id", params.agentId)
      .maybeSingle();

    if (!agent || !agent.telegram_bot_token_enc) {
      return NextResponse.json({ ok: false, error: "Bot not connected" }, { status: 404 });
    }

    // Verify Telegram secret header if stored
    const headerSecret = req.headers.get("x-telegram-bot-api-secret-token");
    if (
      agent.telegram_webhook_secret &&
      headerSecret !== agent.telegram_webhook_secret
    ) {
      return NextResponse.json({ ok: false, error: "Unauthorized webhook" }, { status: 401 });
    }

    const update = await req.json();
    const msg = update?.message;
    const chatId = msg?.chat?.id;
    const text = (msg?.text || "").trim();

    if (!chatId || !text) {
      return NextResponse.json({ ok: true });
    }

    const rl = checkRateLimit(`tg:${agent.id}:${chatId}`, agent.rate_limit_per_min || 20);
    if (!rl.allowed) {
      return NextResponse.json({ ok: true });
    }

    const botToken = decryptSecret(agent.telegram_bot_token_enc);
    const visitorId = `tg:${chatId}`;

    // Reuse recent conversation for this Telegram chat
    const { data: existingConv } = await db
      .from("conversations")
      .select("id")
      .eq("agent_id", agent.id)
      .eq("channel", "telegram")
      .eq("visitor_id", visitorId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let replyText = "";
    if (text === "/start") {
      replyText =
        (agent.theme as { welcomeMessage?: string })?.welcomeMessage ||
        `Hi! I'm ${agent.name}. How can I help you today?`;
    } else {
      const result = await runAgentChatOnce({
        agent: agent as Agent,
        message: text,
        conversationId: existingConv?.id || null,
        channel: "telegram",
        visitorId,
      });
      replyText = result.reply;
      if (result.citations.length > 0) {
        const cites = result.citations
          .slice(0, 3)
          .map((c) => `${c.title}${c.pageNumber ? ` (p.${c.pageNumber})` : ""}`)
          .join(", ");
        replyText += `\n\nSources: ${cites}`;
      }
    }

    await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: replyText.slice(0, 4000),
        }),
      }
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Telegram webhook error]", err);
    return NextResponse.json({ ok: true });
  }
}
