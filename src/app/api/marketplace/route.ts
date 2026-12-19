import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const db = getSupabaseAdmin();
    const search = req.nextUrl.searchParams.get("q")?.trim() || "";
    const category = req.nextUrl.searchParams.get("category")?.trim() || "";

    let query = db
      .from("marketplace_listings")
      .select(
        "id, agent_id, workspace_id, publisher_id, title, description, category, tags, avatar_type, avatar_icon, avatar_color, avatar_url, system_prompt, personality, starter_questions, theme, clone_count, created_at, updated_at"
      )
      .order("clone_count", { ascending: false })
      .order("created_at", { ascending: false });

    if (category && category !== "All") {
      query = query.eq("category", category);
    }
    if (search) {
      query = query.or(
        `title.ilike.%${search}%,description.ilike.%${search}%`
      );
    }

    const { data, error } = await query.limit(60);
    if (error) throw new HttpError(500, error.message);

    return NextResponse.json({ listings: data || [] });
  } catch (err) {
    return handleApiError(err);
  }
}
