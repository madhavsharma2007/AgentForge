import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { runAgentChatSSE } from "@/lib/chat-engine";
import { getAppUrl } from "@/lib/utils";
import type { Agent, AgentTheme } from "@/types";

export const dynamic = "force-dynamic";

const publicChatSchema = z.object({
  message: z.string().trim().min(1).max(3000),
  conversationId: z.string().uuid().nullable().optional(),
  channel: z.enum(["public", "widget"]).optional().default("public"),
  visitorId: z.string().max(100).optional(),
});

function isOriginAllowed(req: NextRequest, allowedDomains: string[]): boolean {
  if (!allowedDomains || allowedDomains.length === 0) return true;
  const originHeader = req.headers.get("origin") || req.headers.get("referer") || "";
  if (!originHeader) return true;
  try {
    const reqHost = new URL(originHeader).hostname.toLowerCase();
    const appHost = new URL(getAppUrl()).hostname.toLowerCase();
    if (reqHost === "localhost" || reqHost === "127.0.0.1" || reqHost === appHost) {
      return true;
    }
    return allowedDomains.some((d) => {
      const clean = d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      return clean && (reqHost === clean || reqHost.endsWith(`.${clean}`));
    });
  } catch {
    return true;
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const db = getSupabaseAdmin();
    const { data: agent, error } = await db
      .from("agents")
      .select("*")
      .eq("slug", params.slug)
      .maybeSingle();

    if (error) throw new HttpError(500, error.message);
    if (!agent) throw new HttpError(404, "Agent not found.");
    if (agent.status === "paused") {
      throw new HttpError(403, "This agent is currently paused.");
    }

    const theme = agent.theme as AgentTheme;
    if (!isOriginAllowed(req, theme?.allowedDomains || [])) {
      return NextResponse.json(
        { error: "This domain is not allowed to embed this agent." },
        { status: 403 }
      );
    }

    const ip = getClientIp(req.headers);
    const limit = agent.rate_limit_per_min || 20;
    const rl = checkRateLimit(`pub:${agent.slug}:${ip}`, limit);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
        {
          status: 429,
          headers: { "Retry-After": String(rl.retryAfterSec) },
        }
      );
    }

    const body = publicChatSchema.parse(await req.json());
    const stream = await runAgentChatSSE({
      agent: agent as Agent,
      message: body.message,
      conversationId: body.conversationId,
      channel: body.channel,
      visitorId: body.visitorId || ip,
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-RateLimit-Remaining": String(rl.remaining),
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
