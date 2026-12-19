"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import {
  MessageSquare,
  Users,
  ThumbsUp,
  Clock,
  HelpCircle,
  Loader2,
  BarChart3,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SelectNative } from "@/components/ui/controls";

interface AnalyticsData {
  kpis: {
    totalChats: number;
    totalMessages: number;
    leadsCount: number;
    feedbackScore: number | null;
    feedbackUp: number;
    feedbackDown: number;
    avgResponseMs: number;
    openUnanswered: number;
  };
  dailyUsage: Array<{ date: string; chats: number; messages: number }>;
  languageSplit: Array<{ name: string; code: string; value: number }>;
  topQuestions: Array<{ question: string; count: number }>;
}

export default function AnalyticsPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [days, setDays] = useState("14");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiFetch<AnalyticsData>(
        `/api/analytics?workspaceId=${activeWorkspaceId}&days=${days}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setData(res);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, days, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  const kpis = data?.kpis;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" />
            Analytics & Insights
          </h1>
          <p className="text-sm text-muted-foreground">
            Track conversations, language trends, feedback quality, and response latency.
          </p>
        </div>
        <SelectNative
          className="w-40"
          value={days}
          onChange={(e) => setDays(e.target.value)}
        >
          <option value="7">Last 7 days</option>
          <option value="14">Last 14 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
        </SelectNative>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5 text-primary" /> Total Chats
                </p>
                <p className="text-2xl font-bold">{kpis?.totalChats ?? 0}</p>
                <p className="text-[11px] text-muted-foreground">
                  {kpis?.totalMessages ?? 0} messages
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-emerald-500" /> Leads Captured
                </p>
                <p className="text-2xl font-bold">{kpis?.leadsCount ?? 0}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <ThumbsUp className="h-3.5 w-3.5 text-sky-500" /> Feedback Score
                </p>
                <p className="text-2xl font-bold">
                  {kpis?.feedbackScore != null ? `${kpis.feedbackScore}%` : "—"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {kpis?.feedbackUp ?? 0} up / {kpis?.feedbackDown ?? 0} down
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-violet-500" /> Avg Response
                </p>
                <p className="text-2xl font-bold">
                  {kpis?.avgResponseMs
                    ? `${(kpis.avgResponseMs / 1000).toFixed(1)}s`
                    : "—"}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 space-y-1">
                <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <HelpCircle className="h-3.5 w-3.5 text-amber-500" /> Open Unanswered
                </p>
                <p className="text-2xl font-bold">{kpis?.openUnanswered ?? 0}</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle className="text-base">Daily Usage</CardTitle>
                <CardDescription>Conversations and messages over time</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data?.dailyUsage || []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="date" fontSize={12} />
                    <YAxis fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="messages"
                      stroke="#6366f1"
                      fill="#6366f1"
                      fillOpacity={0.2}
                      name="Messages"
                    />
                    <Area
                      type="monotone"
                      dataKey="chats"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.2}
                      name="Chats"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle className="text-base">Language Split</CardTitle>
                <CardDescription>English, Hindi & Hinglish user queries</CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.languageSplit || []}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" fontSize={12} />
                    <YAxis fontSize={12} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366f1" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Top Questions</CardTitle>
              <CardDescription>Most frequently asked user messages</CardDescription>
            </CardHeader>
            <CardContent>
              {!data?.topQuestions || data.topQuestions.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">
                  No questions recorded yet. Start testing an agent in the Playground!
                </p>
              ) : (
                <div className="divide-y rounded-lg border">
                  {data.topQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-4 p-3 text-sm"
                    >
                      <span className="truncate">{q.question}</span>
                      <span className="shrink-0 font-semibold text-primary">
                        {q.count}×
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
