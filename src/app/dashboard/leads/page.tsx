"use client";

import React, { useEffect, useState, useCallback } from "react";
import { UserPlus, Download, Trash2, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, Card, CardContent } from "@/components/ui/card";
import type { Lead } from "@/types";

export default function LeadsPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspaceId } = useWorkspace();
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ leads: Lead[] }>(
        `/api/leads?workspaceId=${activeWorkspaceId}`,
        { token, workspaceId: activeWorkspaceId }
      );
      setLeads(res.leads);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, getToken]);

  useEffect(() => {
    load();
  }, [load]);

  async function exportCsv() {
    try {
      const token = await getToken();
      const res = await fetch(`/api/leads/export?workspaceId=${activeWorkspaceId}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "x-workspace-id": activeWorkspaceId || "",
        },
      });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "agentforge-leads.csv";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Leads CSV downloaded!");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Export failed");
    }
  }

  async function deleteLead(id: string) {
    try {
      const token = await getToken();
      await apiFetch(`/api/leads/${id}`, {
        method: "DELETE",
        token,
        workspaceId: activeWorkspaceId,
      });
      setLeads((prev) => prev.filter((l) => l.id !== id));
      toast.success("Lead deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  const filtered = leads.filter((l) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (l.name || "").toLowerCase().includes(q) ||
      (l.email || "").toLowerCase().includes(q) ||
      (l.phone || "").toLowerCase().includes(q) ||
      (l.agent?.name || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" />
            Captured Leads
          </h1>
          <p className="text-sm text-muted-foreground">
            Contacts collected automatically inside chat widgets and public links.
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv}>
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search name, email, phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No leads captured yet. Enable lead capture in any agent&apos;s Lead Form tab.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="text-left p-3 font-medium">Name</th>
                  <th className="text-left p-3 font-medium">Email</th>
                  <th className="text-left p-3 font-medium">Phone</th>
                  <th className="text-left p-3 font-medium">Agent</th>
                  <th className="text-left p-3 font-medium">Channel</th>
                  <th className="text-left p-3 font-medium">Extra Fields</th>
                  <th className="text-left p-3 font-medium">Captured</th>
                  <th className="text-right p-3 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {filtered.map((lead) => (
                  <tr key={lead.id} className="hover:bg-muted/30">
                    <td className="p-3 font-medium">{lead.name || "—"}</td>
                    <td className="p-3 text-muted-foreground">{lead.email || "—"}</td>
                    <td className="p-3 text-muted-foreground">{lead.phone || "—"}</td>
                    <td className="p-3">{lead.agent?.name || "—"}</td>
                    <td className="p-3">
                      <Badge variant="outline" className="capitalize text-[10px]">
                        {lead.source_channel}
                      </Badge>
                    </td>
                    <td className="p-3 text-xs text-muted-foreground">
                      {Object.keys(lead.custom_fields || {}).length > 0
                        ? Object.entries(lead.custom_fields)
                            .map(([k, v]) => `${k}: ${v}`)
                            .join(", ")
                        : "—"}
                    </td>
                    <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(lead.created_at).toLocaleString()}
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive"
                        onClick={() => deleteLead(lead.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
