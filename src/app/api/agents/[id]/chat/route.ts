import { NextRequest } from "next/server";
import { z } from "zod";
import { requireAgentAccess } from "@/lib/auth-server";
import { handleApiError } from "@/lib/config";
import { runAgentChatSSE } from "@/lib/chat-engine";
import type { Agent } from "@/types";

export const dynamic = "force-dynamic";

const chatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  conversationId: z.string().uuid().nullable().optional(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { agent, user } = await requireAgentAccess(req, params.id, "viewer");
    const body = chatSchema.parse(await req.json());

    const stream = await runAgentChatSSE({
      agent: agent as Agent,
      message: body.message,
      conversationId: body.conversationId,
      channel: "playground",
      visitorId: user.uid,
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
