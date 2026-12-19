import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { isWithinBusinessHours } from "@/lib/business-hours";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  { params }: { params: { slug: string } }
) {
  try {
    const db = getSupabaseAdmin();
    const { data: agent, error } = await db
      .from("agents")
      .select(
        "id, slug, name, description, status, avatar_type, avatar_icon, avatar_color, avatar_url, starter_questions, theme, business_hours, offline_message, lead_config"
      )
      .eq("slug", params.slug)
      .maybeSingle();

    if (error) throw new HttpError(500, error.message);
    if (!agent) throw new HttpError(404, "Agent not found.");
    if (agent.status === "paused") {
      throw new HttpError(403, "This agent is currently paused.");
    }

    const isOpen = isWithinBusinessHours(agent.business_hours);

    return NextResponse.json({
      agent: {
        ...agent,
        isOffline: !isOpen,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
