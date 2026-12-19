"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Users, UserPlus, Trash2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { useWorkspace } from "@/components/workspace-provider";
import { apiFetch } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { SelectNative } from "@/components/ui/controls";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Role, WorkspaceMember } from "@/types";

export default function TeamPage() {
  const { user, getToken } = useAuth();
  const { activeWorkspace, activeWorkspaceId, refreshWorkspaces, setActiveWorkspaceId } =
    useWorkspace();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "editor" | "viewer">("editor");
  const [inviting, setInviting] = useState(false);

  const [newWsName, setNewWsName] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);

  const loadMembers = useCallback(async () => {
    if (!user || !activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ members: WorkspaceMember[] }>(
        `/api/workspaces/${activeWorkspaceId}`,
        { token }
      );
      setMembers(res.members);
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [user, activeWorkspaceId, getToken]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspaceId) return;
    setInviting(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ emailSent: boolean }>(
        `/api/workspaces/${activeWorkspaceId}/members`,
        {
          method: "POST",
          token,
          body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
        }
      );
      toast.success(
        res.emailSent
          ? `Invitation emailed to ${inviteEmail}!`
          : `Added invite for ${inviteEmail}. They'll join automatically when they sign up with that email.`
      );
      setInviteEmail("");
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invite failed");
    } finally {
      setInviting(false);
    }
  }

  async function changeRole(memberId: string, role: Role) {
    if (!activeWorkspaceId) return;
    try {
      const token = await getToken();
      await apiFetch(`/api/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "PATCH",
        token,
        body: JSON.stringify({ role }),
      });
      toast.success("Member role updated");
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Role update failed");
    }
  }

  async function removeMember(memberId: string) {
    if (!activeWorkspaceId || !window.confirm("Remove this member from workspace?")) return;
    try {
      const token = await getToken();
      await apiFetch(`/api/workspaces/${activeWorkspaceId}/members/${memberId}`, {
        method: "DELETE",
        token,
      });
      toast.success("Member removed");
      await loadMembers();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Remove failed");
    }
  }

  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    if (newWsName.trim().length < 2) return;
    setCreatingWs(true);
    try {
      const token = await getToken();
      const res = await apiFetch<{ workspace: { id: string; name: string } }>(
        "/api/workspaces",
        {
          method: "POST",
          token,
          body: JSON.stringify({ name: newWsName.trim() }),
        }
      );
      toast.success(`Created workspace "${res.workspace.name}"!`);
      setNewWsName("");
      await refreshWorkspaces();
      setActiveWorkspaceId(res.workspace.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Create workspace failed");
    } finally {
      setCreatingWs(false);
    }
  }

  const canManage =
    !activeWorkspace || ["owner", "admin"].includes(activeWorkspace.role);

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Team & Workspaces
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage members and RBAC permissions (Owner, Admin, Editor, Viewer) enforced on
          every API route.
        </p>
      </div>

      {/* Invite Form */}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              Invite Team Member
            </CardTitle>
            <CardDescription>
              Add teammates to <strong>{activeWorkspace?.name}</strong> by email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleInvite}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <Input
                type="email"
                placeholder="teammate@company.com"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                required
              />
              <SelectNative
                className="sm:w-36"
                value={inviteRole}
                onChange={(e) =>
                  setInviteRole(e.target.value as "admin" | "editor" | "viewer")
                }
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </SelectNative>
              <Button type="submit" disabled={inviting}>
                {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Invite
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Members Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Members ({members.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-primary" />
            </div>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              No members found yet.
            </p>
          ) : (
            <div className="divide-y rounded-lg border">
              {members.map((m) => (
                <div
                  key={m.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      {m.user?.name || m.email}
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      {m.email}
                      <Badge
                        variant={m.status === "active" ? "success" : "warning"}
                        className="capitalize text-[10px]"
                      >
                        {m.status}
                      </Badge>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.role === "owner" || !canManage ? (
                      <Badge className="capitalize">{m.role}</Badge>
                    ) : (
                      <>
                        <SelectNative
                          className="h-8 w-28 text-xs"
                          value={m.role}
                          onChange={(e) => changeRole(m.id, e.target.value as Role)}
                        >
                          <option value="admin">Admin</option>
                          <option value="editor">Editor</option>
                          <option value="viewer">Viewer</option>
                        </SelectNative>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive"
                          onClick={() => removeMember(m.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create Workspace */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Create New Workspace</CardTitle>
          <CardDescription>
            Separate agents, knowledge bases, and leads across brands or clients.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={createWorkspace} className="flex gap-2.5">
            <div className="flex-1">
              <Label className="sr-only">Workspace Name</Label>
              <Input
                placeholder="e.g., Acme Retail India"
                value={newWsName}
                onChange={(e) => setNewWsName(e.target.value)}
                required
              />
            </div>
            <Button type="submit" variant="outline" disabled={creatingWs}>
              {creatingWs ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Create
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
