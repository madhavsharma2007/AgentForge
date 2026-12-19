import { NextRequest } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError, HttpError } from "@/lib/config";
import { toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const { data, error } = await db
      .from("leads")
      .select("id, name, email, phone, source_channel, custom_fields, created_at, agents(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    if (error) throw new HttpError(500, error.message);

    const headers = ["Name", "Email", "Phone", "Agent", "Channel", "Custom Fields", "Captured At"];
    const rows = (data || []).map((l) => {
      const ag = Array.isArray(l.agents) ? l.agents[0] : l.agents;
      return [
        l.name || "",
        l.email || "",
        l.phone || "",
        ag?.name || "",
        l.source_channel,
        JSON.stringify(l.custom_fields || {}),
        l.created_at,
      ];
    });

    return new Response(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="agentforge-leads.csv"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
