import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth-server";
import { handleApiError } from "@/lib/config";
import { generateChatResponse } from "@/lib/gemini";
import { AVATAR_ICONS, AVATAR_COLORS } from "@/lib/avatar-icons";

const masterAiSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(30),
  forceGenerate: z.boolean().optional().default(false),
});

const MASTER_SYSTEM_PROMPT = `You are Master AI inside AgentForge, an expert AI architect that designs specialized business chatbots.

Your job is to:
1. When the user describes their business, ask 2 to 4 concise, high-signal follow-up questions (tone, audience, key tasks/policies, languages, lead goals) so you can design an outstanding agent.
2. As soon as you have answered enough context (typically after 1–2 user replies) OR if the user asks you to generate immediately, produce the complete agent configuration.

ALWAYS respond strictly as valid JSON matching one of these two shapes:

Shape A (still gathering info):
{
  "ready": false,
  "reply": "Short friendly message with 2-4 crisp numbered follow-up questions."
}

Shape B (ready to create agent):
{
  "ready": true,
  "reply": "Great! I've drafted your custom AI agent below. Review or tweak anything and click Save Agent.",
  "agent": {
    "name": "Short catchy agent name",
    "description": "One-sentence summary of what the agent does",
    "personality": "friendly" | "professional" | "funny" | "strict",
    "system_prompt": "Detailed, well-structured production system prompt with role, scope, tone, RAG grounding rules, and escalation guidance",
    "starter_questions": ["Question 1", "Question 2", "Question 3", "Question 4"],
    "welcome_message": "Friendly opening greeting",
    "avatar_icon": "One icon name from the allowed list",
    "avatar_color": "One hex color from the allowed list"
  }
}

Allowed avatar_icon values: ${AVATAR_ICONS.join(", ")}
Allowed avatar_color values: ${AVATAR_COLORS.join(", ")}`;

export async function POST(req: NextRequest) {
  try {
    await requireAuth(req);
    const body = masterAiSchema.parse(await req.json());

    const lastUser = body.messages[body.messages.length - 1];
    const history = body.messages.slice(0, -1).map((m) => ({
      role: (m.role === "assistant" ? "model" : "user") as "user" | "model",
      content: m.content,
    }));

    const userPrompt = body.forceGenerate
      ? `${lastUser.content}\n\n[INSTRUCTION: Generate the complete agent JSON now with "ready": true.]`
      : lastUser.content;

    const raw = await generateChatResponse({
      systemInstruction: MASTER_SYSTEM_PROMPT,
      history,
      userMessage: userPrompt,
      temperature: 0.5,
      jsonMode: true,
    });

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return NextResponse.json({ ready: false, reply: raw });
      }
      parsed = JSON.parse(jsonMatch[0]);
    }

    return NextResponse.json(parsed);
  } catch (err) {
    return handleApiError(err);
  }
}
