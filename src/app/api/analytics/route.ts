import { NextRequest, NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/auth-server";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { handleApiError } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const wsId =
      req.nextUrl.searchParams.get("workspaceId") ||
      req.headers.get("x-workspace-id");
    const days = Math.min(90, Math.max(7, Number(req.nextUrl.searchParams.get("days") || 14)));
    const { workspaceId } = await requireWorkspaceAccess(req, wsId, "viewer");
    const db = getSupabaseAdmin();

    const since = new Date(Date.now() - days * 86400_000).toISOString();

    const [
      { data: agents },
      { data: conversations },
      { count: leadsCount },
      { data: feedbackRows },
      { count: unansweredCount },
    ] = await Promise.all([
      db.from("agents").select("id, name").eq("workspace_id", workspaceId),
      db
        .from("conversations")
        .select("id, language, started_at, agent_id")
        .eq("workspace_id", workspaceId)
        .gte("started_at", since),
      db
        .from("leads")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId),
      db
        .from("feedback")
        .select("rating")
        .eq("workspace_id", workspaceId),
      db
        .from("unanswered_questions")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("status", "open"),
    ]);

    const agentIds = (agents || []).map((a) => a.id);
    let messages: Array<{
      role: string;
      content: string;
      language: string;
      response_time_ms: number | null;
      created_at: string;
    }> = [];

    if (agentIds.length > 0) {
      const { data: msgRows } = await db
        .from("messages")
        .select("role, content, language, response_time_ms, created_at")
        .in("agent_id", agentIds)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(2000);
      messages = msgRows || [];
    }

    // Daily usage buckets
    const dailyMap = new Map<string, { date: string; chats: number; messages: number }>();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000).toISOString().slice(0, 10);
      dailyMap.set(d, { date: d.slice(5), chats: 0, messages: 0 });
    }
    for (const c of conversations || []) {
      const k = c.started_at.slice(0, 10);
      const b = dailyMap.get(k);
      if (b) b.chats += 1;
    }
    for (const m of messages) {
      const k = m.created_at.slice(0, 10);
      const b = dailyMap.get(k);
      if (b) b.messages += 1;
    }

    // Language split
    const langCounts: Record<string, number> = { en: 0, hi: 0, hinglish: 0 };
    for (const m of messages.filter((x) => x.role === "user")) {
      const l = m.language || "en";
      langCounts[l] = (langCounts[l] || 0) + 1;
    }

    // Top questions
    const qCounts = new Map<string, number>();
    for (const m of messages) {
      if (m.role !== "user") continue;
      const norm = m.content.trim().slice(0, 120);
      if (norm.length < 4) continue;
      qCounts.set(norm, (qCounts.get(norm) || 0) + 1);
    }
    const topQuestions = Array.from(qCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([question, count]) => ({ question, count }));

    // Avg response time
    const timings = messages
      .filter((m) => m.role === "assistant" && typeof m.response_time_ms === "number")
      .map((m) => m.response_time_ms as number);
    const avgResponseMs =
      timings.length > 0
        ? Math.round(timings.reduce((s, n) => s + n, 0) / timings.length)
        : 0;

    // Feedback score
    const up = (feedbackRows || []).filter((f) => f.rating === "up").length;
    const down = (feedbackRows || []).filter((f) => f.rating === "down").length;
    const totalFb = up + down;
    const feedbackScore = totalFb > 0 ? Math.round((up / totalFb) * 100) : null;

    return NextResponse.json({
      kpis: {
        totalChats: (conversations || []).length,
        totalMessages: messages.length,
        leadsCount: leadsCount || 0,
        feedbackScore,
        feedbackUp: up,
        feedbackDown: down,
        avgResponseMs,
        openUnanswered: unansweredCount || 0,
      },
      dailyUsage: Array.from(dailyMap.values()),
      languageSplit: [
        { name: "English", code: "en", value: langCounts.en || 0 },
        { name: "Hindi", code: "hi", value: langCounts.hi || 0 },
        { name: "Hinglish", code: "hinglish", value: langCounts.hinglish || 0 },
      ],
      topQuestions,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
