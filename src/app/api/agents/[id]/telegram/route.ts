import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAgentAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { decryptSecret, encryptSecret, randomToken } from "@/lib/crypto";
import { getAppUrl } from "@/lib/utils";

const connectSchema = z.object({
  botToken: z.string().trim().min(20).max(200),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent } = await requireAgentAccess(req, params.id, "admin");
    const body = connectSchema.parse(await req.json());

    // Validate token with Telegram getMe
    const meRes = await fetch(
      `https://api.telegram.org/bot${encodeURIComponent(body.botToken)}/getMe`
    );
    const meData = await meRes.json();
    if (!meRes.ok || !meData.ok || !meData.result?.username) {
      throw new HttpError(
        400,
        meData?.description || "Invalid Telegram bot token. Check your token from @BotFather."
      );
    }

    const botUsername = meData.result.username as string;
    const secret = randomToken(20);
    const encrypted = encryptSecret(body.botToken);
    const appUrl = (req.nextUrl.origin || getAppUrl()).replace(/\/+$/, "");
    const webhookUrl = `${appUrl}/api/telegram/webhook/${agent.id}`;

    // Register webhook with Telegram (note: Telegram requires HTTPS in production)
    let webhookRegistered = false;
    let webhookNote = "";
    if (webhookUrl.startsWith("https://")) {
      const whRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(body.botToken)}/setWebhook`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: webhookUrl,
            secret_token: secret,
          }),
        }
      );
      const whData = await whRes.json();
      webhookRegistered = Boolean(whData.ok);
      if (!webhookRegistered) webhookNote = whData.description || "Webhook registration failed";
    } else {
      webhookNote =
        "Saved token! Note: Telegram requires an HTTPS URL for webhooks. Deploy to Vercel (or use ngrok) and reconnect to activate live webhook delivery.";
    }

    const db = getSupabaseAdmin();
    await db
      .from("agents")
      .update({
        telegram_bot_token_enc: encrypted,
        telegram_webhook_secret: secret,
        telegram_bot_username: botUsername,
      })
      .eq("id", agent.id);

    return NextResponse.json({
      ok: true,
      botUsername,
      webhookUrl,
      webhookRegistered,
      note: webhookNote,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent } = await requireAgentAccess(req, params.id, "admin");
    if (agent.telegram_bot_token_enc) {
      try {
        const token = decryptSecret(agent.telegram_bot_token_enc);
        await fetch(
          `https://api.telegram.org/bot${encodeURIComponent(token)}/deleteWebhook`
        );
      } catch {
        // Continue disconnecting even if remote delete fails
      }
    }

    const db = getSupabaseAdmin();
    await db
      .from("agents")
      .update({
        telegram_bot_token_enc: null,
        telegram_webhook_secret: null,
        telegram_bot_username: null,
      })
      .eq("id", agent.id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
