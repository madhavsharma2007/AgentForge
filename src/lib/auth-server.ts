import type { NextRequest } from "next/server";
import { verifyFirebaseToken } from "./firebase-admin";
import { getSupabaseAdmin } from "./supabase-admin";
import { HttpError } from "./config";
import type { Role } from "@/types";

export interface AuthenticatedContext {
  uid: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
}

const ROLE_RANK: Record<Role, number> = {
  viewer: 1,
  editor: 2,
  admin: 3,
  owner: 4,
};

export function hasRole(userRole: Role, requiredRole: Role): boolean {
  return ROLE_RANK[userRole] >= ROLE_RANK[requiredRole];
}

export async function requireAuth(req: NextRequest): Promise<AuthenticatedContext> {
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

  if (!token) {
    throw new HttpError(401, "Authentication required. Missing Bearer token.");
  }

  let decoded;
  try {
    decoded = await verifyFirebaseToken(token);
  } catch (err) {
    if ((err as { name?: string })?.name === "ConfigError") {
      throw err;
    }
    throw new HttpError(401, "Invalid or expired Firebase ID token.");
  }

  const email = (decoded.email || "").toLowerCase();
  if (!email) {
    throw new HttpError(401, "Authenticated account must have an email address.");
  }

  const db = getSupabaseAdmin();

  // Upsert user row
  await db.from("users").upsert(
    {
      id: decoded.uid,
      email,
      name: decoded.name || email.split("@")[0],
      avatar_url: decoded.picture || null,
    },
    { onConflict: "id" }
  );

  // Auto-claim any pending invites for this email
  await db
    .from("workspace_members")
    .update({ user_id: decoded.uid, status: "active" })
    .eq("email", email)
    .eq("status", "invited");

  return {
    uid: decoded.uid,
    email,
    name: decoded.name || email.split("@")[0],
    avatarUrl: decoded.picture || null,
  };
}

export async function ensureDefaultWorkspace(user: AuthenticatedContext): Promise<string> {
  const db = getSupabaseAdmin();

  const { data: memberships } = await db
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.uid)
    .eq("status", "active")
    .order("created_at", { ascending: true })
    .limit(1);

  if (memberships && memberships.length > 0) {
    return memberships[0].workspace_id;
  }

  const wsName = `${user.name || "My"}'s Workspace`;
  const { data: ws, error: wsErr } = await db
    .from("workspaces")
    .insert({ name: wsName, owner_id: user.uid })
    .select("id")
    .single();

  if (wsErr || !ws) {
    throw new HttpError(500, wsErr?.message || "Failed to create default workspace");
  }

  await db.from("workspace_members").insert({
    workspace_id: ws.id,
    user_id: user.uid,
    email: user.email,
    role: "owner",
    status: "active",
  });

  return ws.id;
}

export async function requireWorkspaceAccess(
  req: NextRequest,
  workspaceId: string | null,
  minRole: Role = "viewer"
): Promise<{ user: AuthenticatedContext; workspaceId: string; role: Role }> {
  const user = await requireAuth(req);
  const db = getSupabaseAdmin();

  const targetWsId = workspaceId || (await ensureDefaultWorkspace(user));

  const { data: member, error } = await db
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", targetWsId)
    .eq("user_id", user.uid)
    .eq("status", "active")
    .maybeSingle();

  if (error) {
    throw new HttpError(500, error.message);
  }
  if (!member) {
    throw new HttpError(403, "You do not have access to this workspace.");
  }

  const role = member.role as Role;
  if (!hasRole(role, minRole)) {
    throw new HttpError(
      403,
      `This action requires '${minRole}' role or higher (your role: '${role}').`
    );
  }

  return { user, workspaceId: targetWsId, role };
}

export async function requireAgentAccess(
  req: NextRequest,
  agentId: string,
  minRole: Role = "viewer"
) {
  const user = await requireAuth(req);
  const db = getSupabaseAdmin();

  const { data: agent, error } = await db
    .from("agents")
    .select("*")
    .eq("id", agentId)
    .maybeSingle();

  if (error) throw new HttpError(500, error.message);
  if (!agent) throw new HttpError(404, "Agent not found.");

  const { data: member } = await db
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", agent.workspace_id)
    .eq("user_id", user.uid)
    .eq("status", "active")
    .maybeSingle();

  if (!member) {
    throw new HttpError(403, "You do not have access to this agent.");
  }

  const role = member.role as Role;
  if (!hasRole(role, minRole)) {
    throw new HttpError(
      403,
      `This action requires '${minRole}' role or higher (your role: '${role}').`
    );
  }

  return { user, agent, role, workspaceId: agent.workspace_id as string };
}
